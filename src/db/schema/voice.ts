import { boolean, index, jsonb, pgEnum, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { createdAt, id } from './common.js';
import { founders } from './founders.js';

export interface TranscriptTurn {
  role: 'founder' | 'agent';
  text: string;
  at: string;
}

export const voiceSessions = pgTable(
  'voice_sessions',
  {
    id: id(),
    founderId: uuid()
      .notNull()
      .references(() => founders.id, { onDelete: 'cascade' }),
    roomName: text().notNull().unique(),
    joinTokenHash: text().notNull().unique(),
    topic: text(),
    /** 'link' = founder joins via browser link; 'phone' / 'whatsapp' = Buddy rang them. */
    via: text().$type<'link' | 'phone' | 'whatsapp'>().notNull().default('link'),
    expiresAt: timestamp({ withTimezone: true }).notNull(),
    joinedAt: timestamp({ withTimezone: true }),
    endedAt: timestamp({ withTimezone: true }),
    transcript: jsonb().$type<TranscriptTurn[]>(),
    summary: text(),
    ideaIds: jsonb().$type<string[]>().notNull().default([]),
    createdAt: createdAt(),
  },
  (t) => [index().on(t.founderId, t.createdAt)],
);

export const scheduledCallStatus = pgEnum('scheduled_call_status', [
  'pending',
  'dialing',
  'answered',
  'missed',
  'skipped',
  'cancelled',
]);

/** Calls Buddy decided to place (now or later) by ringing the founder on WhatsApp. */
export const scheduledCalls = pgTable(
  'scheduled_calls',
  {
    id: id(),
    founderId: uuid()
      .notNull()
      .references(() => founders.id, { onDelete: 'cascade' }),
    dueAt: timestamp({ withTimezone: true }).notNull(),
    topic: text(),
    /** The founder asked for this call (skips permission / quiet-hours / cap guardrails). */
    requested: boolean().notNull().default(false),
    status: scheduledCallStatus().notNull().default('pending'),
    /** Why it was skipped or missed (guardrail / SIP status), for debugging and the agent. */
    outcome: text(),
    voiceSessionId: uuid().references(() => voiceSessions.id, { onDelete: 'set null' }),
    /** Meta call id ("wacid.…"), set once LiveKit has dialed. */
    whatsappCallId: text().unique(),
    dialedAt: timestamp({ withTimezone: true }),
    answeredAt: timestamp({ withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index().on(t.founderId, t.dueAt), index().on(t.status, t.dueAt)],
);
