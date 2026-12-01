import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { and, eq, gte } from 'drizzle-orm';
import { z } from 'zod';
import { anthropic } from '../agent/client.js';
import { db } from '../db/client.js';
import { checkins, contentIdeas, founders } from '../db/schema/index.js';
import { env } from '../env.js';
import { addDays, formatPlan, localToday, weekOf } from '../content/plan.js';
import { listIdeas, listPlannedIdeas } from '../content/repository.js';
import { getBrandProfile, getFounder, listMemories, type Founder } from '../founders/repository.js';
import { logger } from '../logger.js';
import { enqueue, QUEUE } from '../queues/index.js';
import { listOpenVideoJobs } from '../video/service.js';
import { isWindowOpen, sendButtons, sendTemplate, sendText } from '../whatsapp/outbound.js';
import { dueCheckin, type CheckinKind } from './schedule.js';

/** Scheduler tick: find founders whose check-in slot is now and enqueue sends. */
export async function scheduleDueCheckins(now = new Date()): Promise<number> {
  const candidates = await db.select().from(founders).where(eq(founders.status, 'active'));
  let queued = 0;
  for (const founder of candidates) {
    const due = dueCheckin(founder, now);
    if (!due) continue;
    const rows = await db
      .insert(checkins)
      .values({ founderId: founder.id, kind: due.kind, localDate: due.localDate })
      .onConflictDoNothing()
      .returning({ id: checkins.id });
    if (!rows[0]) continue;
    await enqueue(
      QUEUE.checkins,
      'send',
      { checkinId: rows[0].id },
      { jobId: `checkin-${rows[0].id}`, attempts: 2 },
    );
    queued++;
  }
  return queued;
}

const composeSchema = z.object({
  message: z.string().describe('the WhatsApp message, under 60 words, in the founder’s language'),
  template_line: z
    .string()
    .describe(
      'a single-line version under 180 characters (no line breaks) for use inside a template',
    ),
});

async function compose(founder: Founder, kind: CheckinKind) {
  const weekAgo = new Date(Date.now() - 7 * 24 * 3600_000);
  const today = localToday(new Date(), founder.timezone);
  // Weekly: the coming 7 days plus last week for a planned-vs-posted tally.
  // Daily: today plus anything overdue.
  const planFrom = kind === 'weekly' ? weekOf(addDays(today, -7)).from : today;
  const planTo = kind === 'weekly' ? addDays(today, 6) : today;
  const [brand, memories, ideas, jobs, postedThisWeek, recentCheckins, planned] = await Promise.all(
    [
      getBrandProfile(founder.id),
      listMemories(founder.id, 10),
      listIdeas(founder.id, {
        statuses: ['idea', 'scripted', 'recorded', 'editing', 'ready'],
        limit: 8,
      }),
      listOpenVideoJobs(founder.id),
      db
        .select({ title: contentIdeas.title })
        .from(contentIdeas)
        .where(
          and(
            eq(contentIdeas.founderId, founder.id),
            eq(contentIdeas.status, 'posted'),
            gte(contentIdeas.updatedAt, weekAgo),
          ),
        ),
      db
        .select({
          kind: checkins.kind,
          message: checkins.message,
          respondedAt: checkins.respondedAt,
        })
        .from(checkins)
        .where(and(eq(checkins.founderId, founder.id), gte(checkins.createdAt, weekAgo))),
      listPlannedIdeas(founder.id, { from: planFrom, to: planTo, includeOverdue: true }),
    ],
  );

  let planLines: string;
  if (kind === 'weekly') {
    const lastWeek = weekOf(addDays(today, -7));
    const last = planned.filter(
      (i) => i.plannedDate! >= lastWeek.from && i.plannedDate! <= lastWeek.to,
    );
    const posted = last.filter((i) => i.status === 'posted').length;
    planLines = `Last week's plan: ${last.length ? `${last.length} planned, ${posted} posted` : 'nothing was planned'}
Already planned for the coming week:
${formatPlan(planned, today)}`;
  } else {
    planLines = `Plan for today (and overdue):\n${formatPlan(planned, today)}`;
  }

  const unanswered = recentCheckins.filter((c) => c.message && !c.respondedAt).length;
  const prompt = `Write a ${kind === 'weekly' ? 'weekly content-planning' : 'daily'} check-in message from Content Buddy (a friendly content companion) to a founder on WhatsApp.

Founder: ${founder.name ?? 'the founder'} (${founder.company ?? 'their startup'}), posts on ${founder.platforms.join(', ') || 'social media'}.
Voice/audience: ${brand.voice ?? '-'} / ${brand.audience ?? '-'}
Pillars: ${brand.pillars.join('; ') || '-'}
Memories: ${memories.map((m) => m.text).join(' | ') || '-'}
Posted this week: ${postedThisWeek.map((p) => p.title).join('; ') || 'nothing yet'}
Ideas in the pipeline: ${ideas.map((i) => `${i.title} [${i.status}]`).join('; ') || 'none'}
Videos in progress: ${jobs.map((j) => j.status).join(', ') || 'none'}
Recent check-ins this week (don't repeat their angle): ${
    recentCheckins
      .map((c) => c.message)
      .filter(Boolean)
      .join(' || ') || 'none'
  }
Unanswered check-ins this week: ${unanswered}
${planLines}${
    brand.stylePlaybook
      ? `\nIf you suggest a hook or opening line, use this hook style: ${brand.stylePlaybook.hooks.slice(0, 3).join(' / ')}`
      : ''
  }

Guidelines:
- One concrete, low-effort nudge. Reference something specific from their pipeline or memories when possible (e.g. "the pricing story idea is scripted - want to record it today?").
- ${
    kind === 'weekly'
      ? 'Invite them to plan the week: by chat now, or a quick voice call. If some posts are already planned, build on them instead of starting over. A short nod to last week is fine.'
      : 'If a post is planned for today, nudge on that first (draft it, record it, or post it). Otherwise, offer to move an overdue post. Make it easy to reply with one line.'
  }
- If they've ignored several check-ins, be lighter and shorter, no guilt.
- No greetings like "Hope you're well". Max one emoji.`;

  const res = await anthropic().beta.messages.parse({
    model: env.AGENT_MODEL,
    max_tokens: 4000,
    output_config: { effort: 'low', format: betaZodOutputFormat(composeSchema) },
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    messages: [{ role: 'user', content: prompt }],
  });
  if (!res.parsed_output)
    throw new Error(`check-in compose failed (stop_reason=${res.stop_reason})`);
  return res.parsed_output;
}

export async function sendCheckin(checkinId: string): Promise<void> {
  const checkin = await db.query.checkins.findFirst({ where: eq(checkins.id, checkinId) });
  if (!checkin || checkin.sentAt) return;
  const founder = await getFounder(checkin.founderId);
  if (!founder || founder.status !== 'active') return;

  const { message, template_line } = await compose(founder, checkin.kind);
  let via: 'text' | 'template';
  if (isWindowOpen(founder)) {
    via = 'text';
    if (checkin.kind === 'weekly') {
      await sendButtons(founder, message, [
        { id: 'checkin:plan_chat', title: 'Plan by chat' },
        { id: 'checkin:plan_call', title: 'Call me' },
      ]);
    } else {
      await sendText(founder, message);
    }
  } else {
    via = 'template';
    await sendTemplate(founder, checkin.kind === 'weekly' ? 'checkinWeekly' : 'checkinDaily', [
      founder.name ?? 'there',
      template_line,
    ]);
  }
  await db
    .update(checkins)
    .set({ sentAt: new Date(), sentVia: via, message })
    .where(eq(checkins.id, checkin.id));
  logger.info({ founderId: founder.id, kind: checkin.kind, via }, '[checkins] sent');
}

/** Manually trigger a check-in now (scripts/checkin-once.ts). */
export async function triggerCheckinNow(founderId: string, kind: CheckinKind = 'daily') {
  const localDate = `manual-${new Date().toISOString()}`;
  const [row] = await db.insert(checkins).values({ founderId, kind, localDate }).returning();
  await sendCheckin(row!.id);
}
