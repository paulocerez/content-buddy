import { pgEnum, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { createdAt, id } from './common.js';
import { founders } from './founders.js';

export const checkinKind = pgEnum('checkin_kind', ['daily', 'weekly']);

export const checkins = pgTable(
  'checkins',
  {
    id: id(),
    founderId: uuid()
      .notNull()
      .references(() => founders.id, { onDelete: 'cascade' }),
    kind: checkinKind().notNull(),
    /** Local date (YYYY-MM-DD in founder tz) — one check-in per kind per day. */
    localDate: text().notNull(),
    sentVia: text(), // text | template
    message: text(),
    sentAt: timestamp({ withTimezone: true }),
    respondedAt: timestamp({ withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex().on(t.founderId, t.kind, t.localDate)],
);
