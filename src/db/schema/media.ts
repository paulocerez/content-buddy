import {
  bigint,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  real,
  text,
  uuid,
} from 'drizzle-orm/pg-core';
import { createdAt, id } from './common.js';
import { founders } from './founders.js';

export const mediaKind = pgEnum('media_kind', [
  'raw_video',
  'image',
  'audio',
  'document',
  'rendered',
  'preview',
]);

export interface TranscriptWord {
  word: string;
  start: number;
  end: number;
  punctuated?: string;
}

export const mediaAssets = pgTable(
  'media_assets',
  {
    id: id(),
    founderId: uuid()
      .notNull()
      .references(() => founders.id, { onDelete: 'cascade' }),
    kind: mediaKind().notNull(),
    storagePath: text().notNull(),
    mimeType: text().notNull(),
    filename: text(),
    sizeBytes: bigint({ mode: 'number' }),
    durationSec: real(),
    width: integer(),
    height: integer(),
    transcriptText: text(),
    transcriptWords: jsonb().$type<TranscriptWord[]>(),
    sourceWaMessageId: text(),
    createdAt: createdAt(),
  },
  (t) => [index().on(t.founderId, t.createdAt)],
);
