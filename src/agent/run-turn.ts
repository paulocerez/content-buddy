import { mkdir, rm, writeFile, readFile } from 'node:fs/promises';
import Anthropic from '@anthropic-ai/sdk';
import path from 'node:path';
import type {
  BetaContentBlockParam,
  BetaMessage,
  BetaMessageParam,
} from '@anthropic-ai/sdk/resources/beta/messages/messages';
import { and, asc, eq, inArray, isNull, ne } from 'drizzle-orm';
import { db } from '../db/client.js';
import { mediaAssets, waMessages } from '../db/schema/index.js';
import { env } from '../env.js';
import { planWindow } from '../content/plan.js';
import { listIdeas, listPlannedIdeas } from '../content/repository.js';
import { getBrandProfile, getFounder, listMemories } from '../founders/repository.js';
import { errMsg, logger } from '../logger.js';
import { enqueueAgentTurn } from '../queues/index.js';
import { redis } from '../queues/redis.js';
import { storage } from '../storage/index.js';
import { styleExampleStats } from '../style/repository.js';
import { toModelJpeg } from '../video/ffmpeg.js';
import { listOpenVideoJobs } from '../video/service.js';
import { listUpcomingCalls } from '../voice/calls.js';
import { sendText, WhatsAppWindowClosedError } from '../whatsapp/outbound.js';
import { AGENT_BETAS, anthropic } from './client.js';
import { appendMessages, getActiveConversation, loadMessages } from './history.js';
import { buildTurnContext, SYSTEM_PROMPT } from './prompt.js';
import { buildTools, type ToolContext } from './tools.js';

type WaMessage = typeof waMessages.$inferSelect;
type MediaAsset = typeof mediaAssets.$inferSelect;

const MAX_TOOL_ITERATIONS = 12;

async function underRateLimit(founderId: string): Promise<boolean> {
  try {
    const key = `ratelimit:agent:${founderId}:${new Date().toISOString().slice(0, 13)}`;
    const n = await redis().incr(key);
    if (n === 1) await redis().expire(key, 3600);
    return n <= env.AGENT_MAX_TURNS_PER_HOUR;
  } catch {
    return true; // fail open if Redis is down (vetpal pattern)
  }
}

async function imageBlock(asset: MediaAsset): Promise<BetaContentBlockParam | null> {
  const dir = path.join(env.WORK_DIR, 'agent-img', crypto.randomUUID());
  try {
    await mkdir(dir, { recursive: true });
    const src = path.join(dir, 'src');
    const out = path.join(dir, 'out.jpg');
    await writeFile(src, await storage().get(asset.storagePath));
    await toModelJpeg(src, out);
    return {
      type: 'image',
      source: {
        type: 'base64',
        media_type: 'image/jpeg',
        data: (await readFile(out)).toString('base64'),
      },
    };
  } catch (error) {
    logger.warn({ err: errMsg(error), assetId: asset.id }, '[agent] image prep failed');
    return null;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

const fmtSec = (s: number | null) => (s ? `${Math.round(s * 10) / 10}s` : 'unknown length');

/** Render the founder's new WhatsApp messages as one user turn. */
export async function buildUserContent(
  messages: WaMessage[],
  assets: Map<string, MediaAsset>,
  loadImage: (a: MediaAsset) => Promise<BetaContentBlockParam | null> = imageBlock,
): Promise<BetaContentBlockParam[]> {
  const blocks: BetaContentBlockParam[] = [];
  for (const m of messages) {
    const asset = m.mediaAssetId ? assets.get(m.mediaAssetId) : undefined;
    switch (m.type) {
      case 'text':
        blocks.push({ type: 'text', text: m.textBody ?? '' });
        break;
      case 'interactive':
        blocks.push({
          type: 'text',
          text: `[Tapped button: "${m.textBody}" (id: ${m.interactiveId})]`,
        });
        break;
      case 'image': {
        const img = asset ? await loadImage(asset) : null;
        if (img) blocks.push(img);
        blocks.push({
          type: 'text',
          text: `[Image received${asset ? `: asset_id=${asset.id}` : ''}]${m.textBody && m.textBody !== '' ? ` Caption: ${m.textBody}` : ''}`,
        });
        break;
      }
      case 'audio':
        blocks.push({
          type: 'text',
          text: m.transcription
            ? `[Voice note, transcribed]: ${m.transcription}`
            : '[Voice note received, but it could not be transcribed]',
        });
        break;
      case 'video':
        blocks.push({
          type: 'text',
          text: `[Video received: asset_id=${asset?.id ?? 'unknown'}, ${fmtSec(asset?.durationSec ?? null)}${
            asset?.width && asset.height ? `, ${asset.width}x${asset.height}` : ''
          }]${m.textBody ? ` Caption: ${m.textBody}` : ''}`,
        });
        break;
      case 'document':
        blocks.push({
          type: 'text',
          text: `[Document received: ${asset?.filename ?? 'file'} (${asset?.mimeType ?? 'unknown type'}), asset_id=${asset?.id ?? 'unknown'}]`,
        });
        break;
      default:
        blocks.push({ type: 'text', text: m.textBody ?? '[unsupported message]' });
    }
  }
  // The API rejects empty text blocks.
  return blocks.filter((b) => b.type !== 'text' || b.text.trim() !== '');
}

export function finalText(message: BetaMessage): string {
  return message.content
    .filter((b): b is Extract<typeof b, { type: 'text' }> => b.type === 'text')
    .map((b) => b.text)
    .join('\n')
    .trim();
}

const MAX_TURN_RETRIES = 3;

function isRetryable(error: unknown): boolean {
  if (error instanceof Anthropic.APIConnectionError) return true;
  if (error instanceof Anthropic.APIError)
    return error.status === 429 || (error.status ?? 0) >= 500;
  return false;
}

/**
 * Run one agent turn. If it fails before replying, the founder's messages are
 * released again so they aren't silently dropped, and transient API errors are
 * retried a few times with backoff.
 */
export async function runAgentTurn(founderId: string): Promise<void> {
  const released: string[] = [];
  try {
    await runAgentTurnInner(founderId, released);
    await redis()
      .del(`agent-retries:${founderId}`)
      .catch(() => {});
  } catch (error) {
    if (released.length) {
      await db
        .update(waMessages)
        .set({ agentSeenAt: null })
        .where(inArray(waMessages.id, released));
    }
    if (isRetryable(error)) {
      const attempt = await redis()
        .incr(`agent-retries:${founderId}`)
        .catch(() => MAX_TURN_RETRIES + 1);
      await redis()
        .expire(`agent-retries:${founderId}`, 3600)
        .catch(() => {});
      if (attempt <= MAX_TURN_RETRIES) {
        logger.warn(
          { founderId, attempt, err: errMsg(error) },
          '[agent] transient failure, retrying',
        );
        await enqueueAgentTurn(founderId, 15_000 * attempt);
        return;
      }
    }
    throw error;
  }
}

async function runAgentTurnInner(founderId: string, released: string[]): Promise<void> {
  const founder = await getFounder(founderId);
  if (!founder) return;

  const pending = await db
    .select()
    .from(waMessages)
    .where(
      and(
        eq(waMessages.founderId, founderId),
        eq(waMessages.direction, 'inbound'),
        isNull(waMessages.agentSeenAt),
      ),
    )
    .orderBy(asc(waMessages.createdAt));
  if (pending.length === 0) return;

  if (!(await underRateLimit(founderId))) {
    logger.warn({ founderId }, '[agent] rate limited');
    return;
  }

  // Mark consumed up-front so a crash can't cause a double reply loop.
  const now = new Date();
  await db
    .update(waMessages)
    .set({ agentSeenAt: now })
    .where(
      inArray(
        waMessages.id,
        pending.map((m) => m.id),
      ),
    );
  released.push(...pending.map((m) => m.id));

  const autoSent = await db
    .select()
    .from(waMessages)
    .where(
      and(
        eq(waMessages.founderId, founderId),
        eq(waMessages.direction, 'outbound'),
        ne(waMessages.sentBy, 'agent'),
        isNull(waMessages.agentSeenAt),
      ),
    )
    .orderBy(asc(waMessages.createdAt));
  if (autoSent.length) {
    await db
      .update(waMessages)
      .set({ agentSeenAt: now })
      .where(
        inArray(
          waMessages.id,
          autoSent.map((m) => m.id),
        ),
      );
    released.push(...autoSent.map((m) => m.id));
  }

  const assetIds = pending.map((m) => m.mediaAssetId).filter((x): x is string => !!x);
  const assets = new Map(
    (assetIds.length
      ? await db.select().from(mediaAssets).where(inArray(mediaAssets.id, assetIds))
      : []
    ).map((a) => [a.id, a]),
  );

  const [
    brand,
    memories,
    ideas,
    plan,
    openJobs,
    { conversation, previousSummary },
    styleStats,
    upcomingCalls,
  ] = await Promise.all([
    getBrandProfile(founderId),
    listMemories(founderId),
    listIdeas(founderId, { limit: 15 }),
    listPlannedIdeas(founderId, {
      ...planWindow(new Date(), founder.timezone),
      includeOverdue: true,
    }),
    listOpenVideoJobs(founderId),
    getActiveConversation(founderId),
    styleExampleStats(founderId),
    env.CALLING_ENABLED ? listUpcomingCalls(founderId) : Promise.resolve(null),
  ]);
  const history = await loadMessages(conversation.id);

  const userContent = await buildUserContent(pending, assets);
  if (userContent.length === 0) return;

  const newMessages: BetaMessageParam[] = [
    { role: 'user', content: userContent },
    {
      role: 'system',
      clear_at: 'next_user_message',
      content: buildTurnContext({
        founder,
        brand,
        memories,
        ideas,
        plan,
        openJobs,
        styleStats,
        previousSummary: history.length === 0 ? previousSummary : null,
        systemNotices: autoSent.map((m) => (m.textBody ?? '').slice(0, 500)),
        calls: upcomingCalls ? { upcoming: upcomingCalls } : undefined,
      }),
    },
  ];

  const ctx: ToolContext = { founder, delivered: false };
  const runner = anthropic().beta.messages.toolRunner({
    model: env.AGENT_MODEL,
    max_tokens: 16000,
    thinking: { type: 'adaptive' },
    output_config: { effort: 'low' },
    betas: AGENT_BETAS,
    fallbacks: 'default',
    cache_control: { type: 'ephemeral' },
    system: [{ type: 'text', text: SYSTEM_PROMPT, cache_control: { type: 'ephemeral' } }],
    tools: buildTools(ctx),
    messages: [...history, ...newMessages],
    max_iterations: MAX_TOOL_ITERATIONS,
    thread: false,
  });

  let last: BetaMessage | null = null;
  for await (const message of runner) last = message;
  if (!last) throw new Error('Agent produced no message');

  // Persist everything this turn added (user, context, assistant + tool results).
  const all = runner.params.messages;
  const added = all.slice(history.length);
  const tail = added[added.length - 1];
  if (!(tail?.role === 'assistant' && tail.content === last.content)) {
    added.push({ role: 'assistant', content: last.content });
  }
  await appendMessages(founderId, conversation.id, added);
  released.length = 0; // the turn is committed; never replay it

  logger.info(
    {
      founderId,
      stop: last.stop_reason,
      usage: {
        in: last.usage.input_tokens,
        cacheRead: last.usage.cache_read_input_tokens,
        out: last.usage.output_tokens,
      },
    },
    '[agent] turn complete',
  );

  let reply = finalText(last);
  if (last.stop_reason === 'refusal' && !reply) {
    reply = "Sorry, I can't help with that one. Want to try a different angle?";
  }
  const latestFounder = ctx.founder;
  if (reply) {
    try {
      await sendText(latestFounder, reply, { sentBy: 'agent' });
    } catch (error) {
      if (error instanceof WhatsAppWindowClosedError) {
        logger.warn({ founderId }, '[agent] window closed before reply could be sent');
      } else throw error;
    }
  }

  // Messages that arrived while we were thinking get their own turn.
  const more = await db.query.waMessages.findFirst({
    where: and(
      eq(waMessages.founderId, founderId),
      eq(waMessages.direction, 'inbound'),
      isNull(waMessages.agentSeenAt),
    ),
  });
  if (more) await enqueueAgentTurn(founderId, 1_000);
}
