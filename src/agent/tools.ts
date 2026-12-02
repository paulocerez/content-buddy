import { betaZodTool } from '@anthropic-ai/sdk/helpers/beta/zod';
import { z } from 'zod';
import {
  createIdea,
  getMediaAssets,
  listDrafts,
  listIdeas,
  listMedia,
  listPlannedIdeas,
  saveDraft,
  updateIdea,
} from '../content/repository.js';
import {
  addMemory,
  deleteMemory,
  updateBrandProfile,
  updateFounder,
  type Founder,
} from '../founders/repository.js';
import { buildPlanRows, planTableText } from '../content/plan-table.js';
import { addDays, formatPlan, localToday, planWindow } from '../content/plan.js';
import { enqueueStyleDistill } from '../queues/index.js';
import { fetchLinkedInPost } from '../style/fetch-post.js';
import {
  addStyleExample,
  deleteStyleExample,
  listStyleExamples,
  styleExampleStats,
} from '../style/repository.js';
import { createUploadLink } from '../uploads/service.js';
import { CALL_CONSENT_NO, CALL_CONSENT_YES } from '../whatsapp/webhook-parse.js';
import { deliverPreview } from '../video/pipeline.js';
import { approveVideoJob, getVideoJob, reviseVideoJob, startVideoJob } from '../video/service.js';
import { env } from '../env.js';
import {
  CALL_BLOCK_HINT,
  callBlock,
  hasCallPermission,
  MAX_SCHEDULE_AHEAD_MS,
} from '../voice/call-guard.js';
import { callsInLast24h, cancelScheduledCall, scheduleCall } from '../voice/calls.js';
import { ensureVoiceAgent } from '../voice/machine.js';
import { createVoiceSession } from '../voice/sessions.js';
import {
  isWindowOpen,
  sendButtons,
  sendCallPermissionRequest,
  sendCtaUrl,
  sendText,
} from '../whatsapp/outbound.js';

export interface ToolContext {
  founder: Founder;
  /** Set when a tool already delivered a WhatsApp message this turn. */
  delivered: boolean;
}

const json = (v: unknown) => JSON.stringify(v);

const LOCAL_DATE = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .describe('local date in the founder’s timezone, YYYY-MM-DD');
const LOCAL_TIME = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
  .describe('local time, HH:MM (24h)');

const IDEA_STATUSES = [
  'idea',
  'scripted',
  'recorded',
  'editing',
  'ready',
  'posted',
  'dropped',
] as const;

/**
 * Tools are rebuilt per turn (they close over the founder) but their names,
 * descriptions and schemas are identical every time, keeping the cached prefix stable.
 */
export function buildTools(ctx: ToolContext) {
  const founderId = ctx.founder.id;

  return [
    betaZodTool({
      name: 'update_founder_settings',
      description:
        'Update the founder profile and check-in preferences. Only pass fields that changed. Set onboarding_complete=true once onboarding essentials are known.',
      inputSchema: z.object({
        name: z.string().optional(),
        company: z.string().optional(),
        role: z.string().optional(),
        timezone: z.string().optional().describe('IANA timezone, e.g. Europe/Berlin'),
        language: z.string().optional().describe('ISO 639-1 code'),
        platforms: z
          .array(z.string())
          .optional()
          .describe('e.g. ["linkedin","instagram","tiktok","x"]'),
        checkin_cadence: z.enum(['daily', 'weekdays', 'weekly', 'off']).optional(),
        checkin_hour: z.number().int().min(0).max(23).optional(),
        weekly_checkin_day: z
          .number()
          .int()
          .min(1)
          .max(7)
          .optional()
          .describe('1=Monday ... 7=Sunday'),
        onboarding_complete: z.boolean().optional(),
        paused: z.boolean().optional().describe('pause or resume all proactive messages'),
      }),
      run: async (i) => {
        if (i.timezone) {
          try {
            new Intl.DateTimeFormat('en', { timeZone: i.timezone });
          } catch {
            return `Error: "${i.timezone}" is not a valid IANA timezone.`;
          }
        }
        const status =
          i.paused === true
            ? 'paused'
            : i.onboarding_complete || (i.paused === false && ctx.founder.status === 'paused')
              ? 'active'
              : undefined;
        const updated = await updateFounder(founderId, {
          name: i.name,
          company: i.company,
          role: i.role,
          timezone: i.timezone,
          language: i.language,
          platforms: i.platforms,
          checkinCadence: i.checkin_cadence,
          checkinHour: i.checkin_hour,
          weeklyCheckinDay: i.weekly_checkin_day,
          status,
          onboardedAt: i.onboarding_complete && !ctx.founder.onboardedAt ? new Date() : undefined,
        });
        if (updated) ctx.founder = updated;
        return 'Saved.';
      },
    }),

    betaZodTool({
      name: 'update_brand_profile',
      description:
        "Update the founder's brand profile (the long-term memory of who they are and how they want to come across). List fields replace the whole list, so include existing items you want to keep.",
      inputSchema: z.object({
        one_liner: z.string().optional().describe('what the company does in one sentence'),
        audience: z.string().optional(),
        voice: z
          .string()
          .optional()
          .describe('tone and style, e.g. "direct, nerdy, self-deprecating"'),
        goals: z.string().optional().describe('what they want social media to achieve'),
        pillars: z.array(z.string()).optional().describe('3-5 recurring content themes'),
        dos: z.array(z.string()).optional(),
        donts: z.array(z.string()).optional(),
      }),
      run: async (i) => {
        await updateBrandProfile(founderId, {
          oneLiner: i.one_liner,
          audience: i.audience,
          voice: i.voice,
          goals: i.goals,
          pillars: i.pillars,
          dos: i.dos,
          donts: i.donts,
        });
        return 'Saved.';
      },
    }),

    betaZodTool({
      name: 'save_style_example',
      description:
        "Save a post by a creator the founder admires, to learn their writing style. One post per call: split pastes that contain several posts. Pass only the post text itself, without comments, reaction counts or 'see more'. The style playbook is re-learned automatically a minute or two after the last example, and the founder is told when it's ready.",
      inputSchema: z.object({
        creator: z.string().min(1).max(120).describe('creator name, as the founder refers to them'),
        body: z.string().min(20).max(10000).describe('the full post text, line breaks preserved'),
        platform: z.string().optional().describe('default linkedin'),
        source_url: z.string().url().optional(),
      }),
      run: async (i) => {
        const ex = await addStyleExample({
          founderId,
          creator: i.creator,
          body: i.body,
          platform: i.platform,
          sourceUrl: i.source_url,
        });
        await enqueueStyleDistill(founderId);
        const stats = await styleExampleStats(founderId);
        return json({ id: ex.id, total_posts: stats.posts, total_creators: stats.creators });
      },
    }),

    betaZodTool({
      name: 'fetch_linkedin_post',
      description:
        'Try to read the text of a public LinkedIn post from its URL (linkedin.com or lnkd.in). Often blocked by LinkedIn; if it fails, ask the founder to paste the post text instead. Does not save anything.',
      inputSchema: z.object({ url: z.string() }),
      run: async (i) => {
        try {
          const post = await fetchLinkedInPost(i.url);
          return post
            ? json({ text: post.text, author: post.author ?? null })
            : 'LinkedIn did not return the post (login wall or blocked). Ask the founder to paste the text.';
        } catch (error) {
          return `Error: ${error instanceof Error ? error.message : String(error)} Ask the founder to paste the text.`;
        }
      },
    }),

    betaZodTool({
      name: 'list_style_examples',
      description:
        'List saved creator example posts, optionally for one creator (use when asked to write "like <creator>", or to show what has been collected).',
      inputSchema: z.object({
        creator: z.string().optional(),
        limit: z.number().int().min(1).max(20).optional(),
      }),
      run: async (i) =>
        json(
          (await listStyleExamples(founderId, { creator: i.creator, limit: i.limit ?? 10 })).map(
            (e) => ({ id: e.id, creator: e.creator, platform: e.platform, body: e.body }),
          ),
        ),
    }),

    betaZodTool({
      name: 'remove_style_example',
      description: 'Delete a saved creator example post. The playbook is re-learned afterwards.',
      inputSchema: z.object({ example_id: z.string().uuid() }),
      run: async (i) => {
        if (!(await deleteStyleExample(founderId, i.example_id))) return 'Not found.';
        await enqueueStyleDistill(founderId);
        return 'Deleted.';
      },
    }),

    betaZodTool({
      name: 'refresh_style_playbook',
      description:
        'Re-learn the style playbook from all saved examples right away (normally automatic). The founder is messaged when done.',
      inputSchema: z.object({}),
      run: async () => {
        if ((await styleExampleStats(founderId)).posts === 0) return 'No examples saved yet.';
        await enqueueStyleDistill(founderId, 0);
        return 'Refreshing; the founder will get a note in a minute or so.';
      },
    }),

    betaZodTool({
      name: 'save_memory',
      description:
        'Save a durable fact worth remembering across conversations (upcoming launches, wins, preferences, recurring struggles). One fact per call.',
      inputSchema: z.object({ text: z.string().min(3).max(500) }),
      run: async (i) => json(await addMemory(founderId, i.text)),
    }),

    betaZodTool({
      name: 'forget_memory',
      description: 'Delete a memory that is outdated or wrong.',
      inputSchema: z.object({ memory_id: z.string() }),
      run: async (i) => ((await deleteMemory(founderId, i.memory_id)) ? 'Deleted.' : 'Not found.'),
    }),

    betaZodTool({
      name: 'save_idea',
      description: 'Save a content idea to the founder’s library.',
      inputSchema: z.object({
        title: z.string(),
        hook: z.string().optional().describe('opening line / first 2 seconds'),
        angle: z.string().optional().describe('the specific story or point of view'),
        format: z
          .string()
          .optional()
          .describe('e.g. talking-head video, text post, carousel, thread'),
        platform: z.string().optional(),
        pillar: z.string().optional(),
        notes: z.string().optional(),
        planned_date: LOCAL_DATE.optional().describe(
          'schedule the post for this local date (YYYY-MM-DD)',
        ),
        planned_time: LOCAL_TIME.optional(),
      }),
      run: async ({ planned_date, planned_time, ...i }) => {
        const idea = await createIdea({
          founderId,
          ...i,
          plannedDate: planned_date ?? null,
          plannedTime: planned_date ? (planned_time ?? null) : null,
          source: 'chat',
        });
        return json({ id: idea.id, status: idea.status, planned_date: idea.plannedDate });
      },
    }),

    betaZodTool({
      name: 'list_ideas',
      description: 'List ideas from the library, optionally filtered by status.',
      inputSchema: z.object({
        statuses: z.array(z.enum(IDEA_STATUSES)).optional(),
        limit: z.number().int().min(1).max(50).optional(),
      }),
      run: async (i) =>
        json(
          (await listIdeas(founderId, { statuses: i.statuses, limit: i.limit })).map((x) => ({
            id: x.id,
            status: x.status,
            title: x.title,
            hook: x.hook,
            angle: x.angle,
            format: x.format,
            platform: x.platform,
            planned_date: x.plannedDate,
            planned_time: x.plannedTime,
          })),
        ),
    }),

    betaZodTool({
      name: 'update_idea',
      description:
        'Update an idea (status, wording, notes, schedule). Mark posted ideas as "posted". Set planned_date to null to unschedule.',
      inputSchema: z.object({
        idea_id: z.string(),
        status: z.enum(IDEA_STATUSES).optional(),
        title: z.string().optional(),
        hook: z.string().optional(),
        angle: z.string().optional(),
        notes: z.string().optional(),
        platform: z.string().optional(),
        format: z.string().optional(),
        planned_date: LOCAL_DATE.nullable().optional(),
        planned_time: LOCAL_TIME.nullable().optional(),
      }),
      run: async ({ idea_id, planned_date, planned_time, ...patch }) => {
        const schedule: { plannedDate?: string | null; plannedTime?: string | null } = {};
        if (planned_date !== undefined) schedule.plannedDate = planned_date;
        if (planned_time !== undefined) schedule.plannedTime = planned_time;
        if (planned_date === null) schedule.plannedTime = null;
        return (await updateIdea(founderId, idea_id, { ...patch, ...schedule }))
          ? 'Updated.'
          : 'Idea not found.';
      },
    }),

    betaZodTool({
      name: 'get_plan',
      description:
        'Show the content plan: scheduled ideas grouped by day, plus overdue ones that were never posted. Defaults to the next 7 days.',
      inputSchema: z.object({
        from: LOCAL_DATE.optional(),
        to: LOCAL_DATE.optional(),
      }),
      run: async (i) => {
        const now = new Date();
        const window = planWindow(now, ctx.founder.timezone);
        const from = i.from ?? window.from;
        const to = i.to ?? (i.from ? from : window.to);
        const today = localToday(now, ctx.founder.timezone);
        const ideas = await listPlannedIdeas(founderId, {
          from,
          to,
          includeOverdue: from <= today,
        });
        return `Plan ${from} to ${to} (today is ${today}):\n${formatPlan(ideas, today, from)}`;
      },
    }),

    betaZodTool({
      name: 'send_plan_table',
      description:
        'Send the founder their content plan as a plain-text table (keyboard characters, monospaced): one block per day in date order, empty days included, late posts on top. Use when they ask for an overview, table or calendar of the plan, or after planning a week. Defaults to the next 7 days, max 14. Delivers the message itself.',
      inputSchema: z.object({
        from: LOCAL_DATE.optional(),
        to: LOCAL_DATE.optional().describe('inclusive; at most 13 days after from'),
        caption: z.string().optional().describe('short line sent above the table'),
      }),
      run: async (i) => {
        const today = localToday(new Date(), ctx.founder.timezone);
        const from = i.from ?? today;
        let to = i.to ?? addDays(from, 6);
        if (to < from) return 'Invalid range: "to" is before "from".';
        if (to > addDays(from, 13)) to = addDays(from, 13);
        const ideas = await listPlannedIdeas(founderId, { from, to, includeOverdue: true });
        const message = (end: string) =>
          `${i.caption ? `${i.caption}\n` : ''}\`\`\`\n${planTableText(buildPlanRows(ideas, { from, to: end }, today))}\n\`\`\``;
        // Stay under WhatsApp's 4096-char text limit by dropping days off the end.
        let text = message(to);
        while (text.length > 4000 && to > from) text = message((to = addDays(to, -1)));
        await sendText(ctx.founder, text, { sentBy: 'agent' });
        ctx.delivered = true;
        return `Plan table sent (${from} to ${to}). The founder saw:\n${text}`;
      },
    }),

    betaZodTool({
      name: 'save_draft',
      description:
        'Save a written draft (post, script or caption) for a platform, optionally linked to an idea.',
      inputSchema: z.object({
        idea_id: z.string().optional(),
        platform: z.string(),
        kind: z.enum(['post', 'script', 'caption', 'thread']),
        body: z.string(),
      }),
      run: async (i) => {
        const draft = await saveDraft({
          founderId,
          ideaId: i.idea_id ?? null,
          platform: i.platform,
          kind: i.kind,
          body: i.body,
        });
        if (i.idea_id && i.kind === 'script')
          await updateIdea(founderId, i.idea_id, { status: 'scripted' });
        return json({ id: draft.id, version: draft.version });
      },
    }),

    betaZodTool({
      name: 'list_drafts',
      description: 'List recent drafts, optionally for one idea.',
      inputSchema: z.object({ idea_id: z.string().optional() }),
      run: async (i) => json(await listDrafts(founderId, i.idea_id)),
    }),

    betaZodTool({
      name: 'list_media',
      description:
        'List media the founder has sent (raw videos, images, voice notes) and rendered videos.',
      inputSchema: z.object({
        kinds: z.array(z.enum(['raw_video', 'image', 'audio', 'document', 'rendered'])).optional(),
        limit: z.number().int().min(1).max(30).optional(),
      }),
      run: async (i) =>
        json(
          (await listMedia(founderId, { kinds: i.kinds, limit: i.limit })).map((m) => ({
            id: m.id,
            kind: m.kind,
            duration_sec: m.durationSec ? Math.round(m.durationSec * 10) / 10 : null,
            size: m.width && m.height ? `${m.width}x${m.height}` : null,
            received: m.createdAt.toISOString(),
            transcript_preview: m.transcriptText?.slice(0, 200) ?? null,
          })),
        ),
    }),

    betaZodTool({
      name: 'request_upload_link',
      description:
        'Create a browser upload link for footage too large for WhatsApp (over ~16 MB or long/high-quality clips). Returns a URL to share with the founder in your reply.',
      inputSchema: z.object({ note: z.string().optional() }),
      run: async (i) =>
        json({ url: await createUploadLink(founderId, i.note), expires_in_hours: 24 }),
    }),

    betaZodTool({
      name: 'start_video_edit',
      description:
        'Start an automated edit of one or more raw videos into a short vertical video with captions. The founder receives a preview on WhatsApp when it is ready (usually a few minutes).',
      inputSchema: z.object({
        asset_ids: z
          .array(z.string())
          .min(1)
          .describe('raw_video media asset ids, in the order to use them'),
        brief: z
          .string()
          .describe(
            'what the video should achieve: angle, target platform, desired length, tone, anything to cut',
          ),
        idea_id: z.string().optional(),
      }),
      run: async (i) => {
        const assets = await getMediaAssets(founderId, i.asset_ids);
        if (!assets.some((a) => a.kind === 'raw_video'))
          return 'Error: none of those ids are raw videos.';
        const job = await startVideoJob({
          founderId,
          assetIds: i.asset_ids,
          brief: i.brief,
          ideaId: i.idea_id,
        });
        return json({ job_id: job.id, status: job.status });
      },
    }),

    betaZodTool({
      name: 'revise_video',
      description:
        'Re-edit a video based on founder feedback. Creates a new revision job and sends a new preview.',
      inputSchema: z.object({
        job_id: z.string(),
        feedback: z
          .string()
          .describe(
            'concrete changes, e.g. "start at the pricing story, drop the intro, shorter captions"',
          ),
      }),
      run: async (i) => {
        const job = await reviseVideoJob(founderId, i.job_id, i.feedback);
        return json({ job_id: job.id, status: job.status });
      },
    }),

    betaZodTool({
      name: 'approve_video',
      description:
        'Mark a rendered video as approved. Returns a full-quality download link and the suggested post caption.',
      inputSchema: z.object({ job_id: z.string() }),
      run: async (i) => {
        const { downloadUrl, postCaption } = await approveVideoJob(founderId, i.job_id);
        return json({ download_url: downloadUrl, link_valid_days: 7, post_caption: postCaption });
      },
    }),

    betaZodTool({
      name: 'send_video_preview',
      description:
        'Re-send the preview video and Approve/Change buttons for a job that is awaiting feedback (e.g. after a "video ready" template). Delivers the message itself.',
      inputSchema: z.object({ job_id: z.string() }),
      run: async (i) => {
        const job = await getVideoJob(founderId, i.job_id);
        if (!job) return 'Not found.';
        if (!job.previewAssetId) return `No preview yet (status: ${job.status}).`;
        await deliverPreview(ctx.founder, job);
        ctx.delivered = true;
        return 'Preview sent.';
      },
    }),

    betaZodTool({
      name: 'get_video_job',
      description: 'Get the status and edit plan of a video job.',
      inputSchema: z.object({ job_id: z.string() }),
      run: async (i) => {
        const job = await getVideoJob(founderId, i.job_id);
        if (!job) return 'Not found.';
        return json({
          id: job.id,
          status: job.status,
          brief: job.brief,
          plan: job.editPlan,
          error: job.error,
        });
      },
    }),

    betaZodTool({
      name: 'start_ideation_call',
      description:
        'Send the founder a link to a live voice ideation call in the browser (valid 30 minutes). Fallback only: when the founder asks for a call, ring them with call_founder instead; use this when call_founder is unavailable or they prefer the browser. Delivers the message itself.',
      inputSchema: z.object({
        topic: z
          .string()
          .optional()
          .describe('what to brainstorm, e.g. "next week’s LinkedIn posts"'),
        message: z.string().describe('short message shown above the call button'),
      }),
      run: async (i) => {
        const { url } = await createVoiceSession(founderId, i.topic);
        void ensureVoiceAgent(); // warm up the voice machine while the founder opens the link
        await sendCtaUrl(ctx.founder, i.message, 'Start call', url, { sentBy: 'agent' });
        ctx.delivered = true;
        return 'Call link sent.';
      },
    }),

    betaZodTool({
      name: 'call_founder',
      description:
        'Ring the founder (phone call to their WhatsApp number) for a live voice ideation call with you, right now or at a time. When the founder asks to be called ("call me", "can you call me", tapping "Call me"), use this with founder_asked=true: it always rings, at any hour, no permission needed. Proactive calls you decide on yourself (founder_asked=false) need their call permission (see "Calls" in the turn context), only go out 09:00-20:00 founder-local, at most 2 per day. If they miss a call they automatically get a call link instead.',
      inputSchema: z.object({
        topic: z.string().describe('what to brainstorm, e.g. "next week’s LinkedIn posts"'),
        founder_asked: z
          .boolean()
          .describe(
            'true when the founder explicitly asked to be called (now or at a time they named)',
          ),
        at: z
          .string()
          .optional()
          .describe(
            'when to call, ISO 8601 with UTC offset, e.g. 2026-12-02T10:00:00+01:00. Omit to call right now.',
          ),
        message: z
          .string()
          .optional()
          .describe(
            'short heads-up sent to the founder now, e.g. "I’ll ring you tomorrow at 10 to plan the week"',
          ),
      }),
      run: async (i) => {
        const now = new Date();
        const dueAt = i.at ? new Date(i.at) : now;
        if (Number.isNaN(dueAt.getTime())) return 'Error: "at" is not a valid ISO 8601 time.';
        if (dueAt.getTime() < now.getTime() - 60_000) return 'Error: that time is in the past.';
        if (dueAt.getTime() - now.getTime() > MAX_SCHEDULE_AHEAD_MS) {
          return 'Error: calls can be booked at most 7 days ahead.';
        }
        const block = callBlock(ctx.founder, dueAt, {
          enabled: env.CALLING_ENABLED,
          callsLast24h: i.at ? 0 : await callsInLast24h(founderId, now),
          requested: i.founder_asked,
        });
        if (block) return `Not scheduled: ${CALL_BLOCK_HINT[block]}`;
        const call = await scheduleCall({
          founderId,
          dueAt,
          topic: i.topic,
          requested: i.founder_asked,
        });
        if (i.message && isWindowOpen(ctx.founder)) {
          await sendText(ctx.founder, i.message, { sentBy: 'agent' });
          ctx.delivered = true;
        }
        return i.at
          ? `Call ${call.id} booked for ${dueAt.toISOString()}.`
          : 'Ringing the founder now.';
      },
    }),

    betaZodTool({
      name: 'cancel_scheduled_call',
      description: 'Cancel a call you booked with call_founder (ids are listed under "Calls").',
      inputSchema: z.object({ id: z.string() }),
      run: async (i) =>
        (await cancelScheduledCall(founderId, i.id))
          ? 'Cancelled.'
          : 'No pending call with that id.',
    }),

    betaZodTool({
      name: 'request_call_permission',
      description:
        'Ask the founder for permission to ring them (yes/no buttons, or WhatsApp’s own prompt). Needed once before call_founder works; it can only be sent so often, so ask at a natural moment and never re-ask right after a decline. Delivers the message itself.',
      inputSchema: z.object({
        message: z
          .string()
          .describe(
            'why you’d like to call, e.g. "Mind if I ring you now and then to brainstorm?"',
          ),
      }),
      run: async (i) => {
        if (!env.CALLING_ENABLED) return CALL_BLOCK_HINT.calling_disabled;
        if (hasCallPermission(ctx.founder, new Date())) return 'You already have permission.';
        if (!isWindowOpen(ctx.founder)) return 'Error: the chat window is closed.';
        if (env.CALL_CHANNEL === 'phone') {
          await sendButtons(
            ctx.founder,
            i.message,
            [
              { id: CALL_CONSENT_YES, title: 'Yes, call me' },
              { id: CALL_CONSENT_NO, title: 'No thanks' },
            ],
            { sentBy: 'agent' },
          );
        } else {
          await sendCallPermissionRequest(ctx.founder, i.message, { sentBy: 'agent' });
        }
        ctx.delivered = true;
        return 'Permission request sent. Their answer arrives as a tapped button; the Calls section then shows the result.';
      },
    }),

    betaZodTool({
      name: 'send_buttons',
      description:
        'Send a message with up to 3 quick-reply buttons (good for simple choices). The founder’s tap comes back as [Tapped button: ...]. Delivers the message itself.',
      inputSchema: z.object({
        body: z.string().max(1024),
        buttons: z
          .array(z.object({ id: z.string().max(200), title: z.string().max(20) }))
          .min(1)
          .max(3),
      }),
      run: async (i) => {
        await sendButtons(ctx.founder, i.body, i.buttons, { sentBy: 'agent' });
        ctx.delivered = true;
        return 'Sent.';
      },
    }),
  ];
}
