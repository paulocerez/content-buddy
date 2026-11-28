import {
  bigserial,
  index,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { createdAt } from './common.js';
import { founders } from './founders.js';

export const agentRole = pgEnum('agent_role', ['user', 'assistant', 'system']);

/**
 * Append-only Claude conversation history. `content` is stored exactly as the
 * API returned / received it (tool_use, tool_result, thinking blocks) so the
 * replayed prefix stays byte-stable for prompt caching and preserved thinking.
 */
export const agentMessages = pgTable(
  'agent_messages',
  {
    seq: bigserial({ mode: 'number' }).primaryKey(),
    founderId: uuid()
      .notNull()
      .references(() => founders.id, { onDelete: 'cascade' }),
    conversationId: uuid().notNull(),
    role: agentRole().notNull(),
    content: jsonb().$type<unknown>().notNull(),
    channel: text().notNull().default('whatsapp'),
    createdAt: createdAt(),
  },
  (t) => [index().on(t.conversationId, t.seq)],
);

/**
 * A conversation segment. History rotates into a new segment after a long gap
 * or when it grows large; the closed segment's summary seeds the next one so
 * requests stay small and old inline images age out.
 */
export const agentConversations = pgTable(
  'agent_conversations',
  {
    id: uuid().primaryKey().defaultRandom(),
    founderId: uuid()
      .notNull()
      .references(() => founders.id, { onDelete: 'cascade' }),
    summary: text(),
    closedAt: timestamp({ withTimezone: true }),
    lastActiveAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    createdAt: createdAt(),
  },
  (t) => [index().on(t.founderId, t.createdAt)],
);
