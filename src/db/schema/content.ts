import { date, index, integer, pgEnum, pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { createdAt, id, updatedAt } from './common.js';
import { founders } from './founders.js';

export const ideaStatus = pgEnum('idea_status', [
  'idea',
  'scripted',
  'recorded',
  'editing',
  'ready',
  'posted',
  'dropped',
]);
export const ideaSource = pgEnum('idea_source', ['chat', 'checkin', 'call', 'agent']);

export const contentIdeas = pgTable(
  'content_ideas',
  {
    id: id(),
    founderId: uuid()
      .notNull()
      .references(() => founders.id, { onDelete: 'cascade' }),
    title: text().notNull(),
    hook: text(),
    angle: text(),
    format: text(), // e.g. talking-head, carousel, text-post
    platform: text(),
    pillar: text(),
    status: ideaStatus().notNull().default('idea'),
    source: ideaSource().notNull().default('chat'),
    notes: text(),
    /** Local date (YYYY-MM-DD in founder tz) the post is planned for. */
    plannedDate: date({ mode: 'string' }),
    /** Optional local time (HH:MM) for the planned post. */
    plannedTime: text(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index().on(t.founderId, t.status), index().on(t.founderId, t.plannedDate)],
);

export const contentDrafts = pgTable(
  'content_drafts',
  {
    id: id(),
    founderId: uuid()
      .notNull()
      .references(() => founders.id, { onDelete: 'cascade' }),
    ideaId: uuid().references(() => contentIdeas.id, { onDelete: 'set null' }),
    platform: text().notNull(),
    kind: text().notNull().default('post'), // post | script | caption
    body: text().notNull(),
    version: integer().notNull().default(1),
    createdAt: createdAt(),
  },
  (t) => [index().on(t.founderId, t.createdAt)],
);
