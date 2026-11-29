import type { BetaMessageParam } from '@anthropic-ai/sdk/resources/beta/messages/messages';
import { and, asc, count, desc, eq, isNull } from 'drizzle-orm';
import { db } from '../db/client.js';
import { agentConversations, agentMessages } from '../db/schema/index.js';
import { env } from '../env.js';
import { errMsg, logger } from '../logger.js';
import { anthropic } from './client.js';

export type Conversation = typeof agentConversations.$inferSelect;

/** Rotate into a new segment after this much inactivity... */
const ROTATE_AFTER_IDLE_MS = 48 * 3600_000;
/** ...or once a segment has this many stored messages. */
const ROTATE_AFTER_MESSAGES = 160;

export async function getActiveConversation(founderId: string): Promise<{
  conversation: Conversation;
  previousSummary: string | null;
}> {
  const current = await db.query.agentConversations.findFirst({
    where: and(eq(agentConversations.founderId, founderId), isNull(agentConversations.closedAt)),
    orderBy: desc(agentConversations.createdAt),
  });

  if (current) {
    const idle = Date.now() - current.lastActiveAt.getTime() > ROTATE_AFTER_IDLE_MS;
    const [{ n } = { n: 0 }] = await db
      .select({ n: count() })
      .from(agentMessages)
      .where(eq(agentMessages.conversationId, current.id));
    if (!idle && n < ROTATE_AFTER_MESSAGES) {
      const prev = await previousSummary(founderId, current.id);
      return { conversation: current, previousSummary: prev };
    }
    const summary = await summarizeConversation(current.id).catch((error) => {
      logger.warn({ err: errMsg(error) }, '[agent] conversation summary failed');
      return null;
    });
    await db
      .update(agentConversations)
      .set({ closedAt: new Date(), summary })
      .where(eq(agentConversations.id, current.id));
  }

  const [created] = await db.insert(agentConversations).values({ founderId }).returning();
  return { conversation: created!, previousSummary: await previousSummary(founderId, created!.id) };
}

async function previousSummary(founderId: string, excludeId: string): Promise<string | null> {
  const rows = await db
    .select({ id: agentConversations.id, summary: agentConversations.summary })
    .from(agentConversations)
    .where(eq(agentConversations.founderId, founderId))
    .orderBy(desc(agentConversations.createdAt))
    .limit(2);
  return rows.find((r) => r.id !== excludeId)?.summary ?? null;
}

export async function loadMessages(conversationId: string): Promise<BetaMessageParam[]> {
  const rows = await db
    .select({ content: agentMessages.content })
    .from(agentMessages)
    .where(eq(agentMessages.conversationId, conversationId))
    .orderBy(asc(agentMessages.seq));
  return sanitizeMessages(rows.map((r) => r.content as BetaMessageParam));
}

const isThinking = (b: { type: string }) => b.type === 'thinking' || b.type === 'redacted_thinking';

/**
 * The API rejects whitespace-only text blocks, but the model sometimes ends a turn with
 * " " (e.g. after a tool already delivered the message). Drop such blocks, and drop any
 * message left with nothing but thinking. Applied on write and on read, so histories
 * stored before this fix are repaired too.
 */
export function sanitizeMessages(messages: BetaMessageParam[]): BetaMessageParam[] {
  const out: BetaMessageParam[] = [];
  for (const m of messages) {
    const original = m.content;
    if (!Array.isArray(original)) {
      if (typeof original !== 'string' || original.trim()) out.push(m);
      continue;
    }
    const content = original.filter((b) => !(b.type === 'text' && !b.text.trim()));
    if (!content.some((b) => !isThinking(b))) continue;
    out.push(content.length === original.length ? m : ({ ...m, content } as BetaMessageParam));
  }
  return out;
}

export async function appendMessages(
  founderId: string,
  conversationId: string,
  messages: BetaMessageParam[],
  channel = 'whatsapp',
) {
  messages = sanitizeMessages(messages);
  if (messages.length === 0) return;
  await db
    .insert(agentMessages)
    .values(
      messages.map((m) => ({ founderId, conversationId, role: m.role, content: m, channel })),
    );
  await db
    .update(agentConversations)
    .set({ lastActiveAt: new Date() })
    .where(eq(agentConversations.id, conversationId));
}

/** Plain-text rendering of a conversation (text blocks only) for summarization. */
export function renderTranscript(messages: BetaMessageParam[]): string {
  const lines: string[] = [];
  for (const m of messages) {
    if (m.role === 'system') continue;
    const blocks = typeof m.content === 'string' ? [{ type: 'text', text: m.content }] : m.content;
    for (const b of blocks as Array<{ type: string; text?: string; name?: string }>) {
      if (b.type === 'text' && b.text)
        lines.push(`${m.role === 'user' ? 'Founder' : 'Buddy'}: ${b.text}`);
      else if (b.type === 'tool_use') lines.push(`Buddy used ${b.name}`);
    }
  }
  return lines.join('\n');
}

async function summarizeConversation(conversationId: string): Promise<string | null> {
  const transcript = renderTranscript(await loadMessages(conversationId));
  if (!transcript.trim()) return null;
  const res = await anthropic().messages.create({
    model: env.AGENT_MODEL,
    max_tokens: 2000,
    output_config: { effort: 'low' },
    messages: [
      {
        role: 'user',
        content: `Summarize this WhatsApp conversation between a founder and their content companion in under 200 words. Capture open threads, commitments (what the founder said they'd post or record), decisions and anything that should carry over. Plain prose.\n\n<conversation>\n${transcript.slice(-60_000)}\n</conversation>`,
      },
    ],
  });
  const text = res.content
    .filter((b) => b.type === 'text')
    .map((b) => b.text)
    .join('\n')
    .trim();
  return text || null;
}
