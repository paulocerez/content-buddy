import {
  index,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { createdAt, id, updatedAt } from './common.js';
import { founders } from './founders.js';

export const waDirection = pgEnum('wa_message_direction', ['inbound', 'outbound']);
export const waMessageType = pgEnum('wa_message_type', [
  'text',
  'image',
  'audio',
  'video',
  'document',
  'interactive',
  'template',
  'unsupported',
]);
export const waMessageStatus = pgEnum('wa_message_status', [
  'received',
  'pending',
  'sent',
  'delivered',
  'read',
  'failed',
]);

/** Dedupe log for Meta webhook deliveries (pattern from vetpal). */
export const waWebhookEvents = pgTable('wa_webhook_events', {
  id: id(),
  eventKey: text().notNull().unique(),
  payload: jsonb().notNull(),
  processedAt: timestamp({ withTimezone: true }),
  error: text(),
  createdAt: createdAt(),
});

export const waMessages = pgTable(
  'wa_messages',
  {
    id: id(),
    founderId: uuid().references(() => founders.id, { onDelete: 'cascade' }),
    waId: text().notNull(),
    providerMessageId: text(),
    contextProviderMessageId: text(),
    direction: waDirection().notNull(),
    type: waMessageType().notNull(),
    status: waMessageStatus().notNull(),
    /** Outbound only: 'agent' (conversational reply) or 'system' (worker/check-in). */
    sentBy: text(),
    textBody: text(),
    /** For interactive replies: the button/list id that was tapped. */
    interactiveId: text(),
    mediaAssetId: uuid(),
    transcription: text(),
    /** Set once the agent has consumed this inbound message in a turn. */
    agentSeenAt: timestamp({ withTimezone: true }),
    error: text(),
    rawPayload: jsonb(),
    sentAt: timestamp({ withTimezone: true }),
    deliveredAt: timestamp({ withTimezone: true }),
    readAt: timestamp({ withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex().on(t.providerMessageId), index().on(t.founderId, t.createdAt)],
);
