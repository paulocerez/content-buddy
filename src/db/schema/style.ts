import { index, pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { createdAt, id } from './common.js';
import { founders } from './founders.js';

/** Posts by creators the founder admires, used to distill their style playbook. */
export const styleExamples = pgTable(
  'style_examples',
  {
    id: id(),
    founderId: uuid()
      .notNull()
      .references(() => founders.id, { onDelete: 'cascade' }),
    creator: text().notNull(),
    platform: text().notNull().default('linkedin'),
    body: text().notNull(),
    sourceUrl: text(),
    createdAt: createdAt(),
  },
  (t) => [index().on(t.founderId, t.createdAt)],
);
