import { index, jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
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
