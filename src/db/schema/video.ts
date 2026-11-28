import { index, jsonb, pgEnum, pgTable, text, uuid } from 'drizzle-orm/pg-core';
import type { EditPlan } from '../../video/edit-plan.js';
import { createdAt, id, updatedAt } from './common.js';
import { contentIdeas } from './content.js';
import { founders } from './founders.js';
import { mediaAssets } from './media.js';

export const videoJobStatus = pgEnum('video_job_status', [
  'queued',
  'transcribing',
  'planning',
  'rendering',
  'awaiting_feedback',
  'approved',
  'failed',
]);

export const videoJobs = pgTable(
  'video_jobs',
  {
    id: id(),
    founderId: uuid()
      .notNull()
      .references(() => founders.id, { onDelete: 'cascade' }),
    ideaId: uuid().references(() => contentIdeas.id, { onDelete: 'set null' }),
    assetIds: jsonb().$type<string[]>().notNull(),
    brief: text().notNull(),
    status: videoJobStatus().notNull().default('queued'),
    editPlan: jsonb().$type<EditPlan>(),
    revisionOf: uuid(),
    feedback: text(),
    outputAssetId: uuid().references(() => mediaAssets.id, { onDelete: 'set null' }),
    previewAssetId: uuid().references(() => mediaAssets.id, { onDelete: 'set null' }),
    error: text(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index().on(t.founderId, t.createdAt)],
);
