import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { createdAt, id, updatedAt } from './common.js';
import type { StylePlaybook } from '../../style/types.js';

export const founderStatus = pgEnum('founder_status', [
  'invited',
  'onboarding',
  'active',
  'paused',
]);
export const checkinCadence = pgEnum('checkin_cadence', ['daily', 'weekdays', 'weekly', 'off']);

export const founders = pgTable('founders', {
  id: id(),
  /** WhatsApp id = E.164 digits without '+'. */
  waId: text().notNull().unique(),
  name: text(),
  company: text(),
  role: text(),
  timezone: text().notNull().default('Europe/Berlin'),
  language: text().notNull().default('en'),
  status: founderStatus().notNull().default('invited'),
  /** Platforms the founder wants to post on, e.g. ["linkedin","tiktok"]. */
  platforms: jsonb().$type<string[]>().notNull().default([]),
  checkinCadence: checkinCadence().notNull().default('weekdays'),
  /** Local hour 0-23 at which check-ins go out. */
  checkinHour: integer().notNull().default(9),
  /** ISO weekday (1=Mon..7=Sun) for the weekly ideation nudge. */
  weeklyCheckinDay: integer().notNull().default(1),
  lastInboundAt: timestamp({ withTimezone: true }),
  /** WhatsApp call permission (business-initiated calls). Cached; Meta's API is the source of truth. */
  callPermissionUntil: timestamp({ withTimezone: true }),
  callPermissionPermanent: boolean().notNull().default(false),
  /** When the founder last declined a call permission request (don't nag). */
  callPermissionDeclinedAt: timestamp({ withTimezone: true }),
  /** Consecutive unanswered calls; Meta revokes permission after a few, so we stop earlier. */
  missedCallStreak: integer().notNull().default(0),
  onboardedAt: timestamp({ withTimezone: true }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const brandProfiles = pgTable('brand_profiles', {
  id: id(),
  founderId: uuid()
    .notNull()
    .unique()
    .references(() => founders.id, { onDelete: 'cascade' }),
  oneLiner: text(),
  audience: text(),
  voice: text(),
  goals: text(),
  pillars: jsonb().$type<string[]>().notNull().default([]),
  dos: jsonb().$type<string[]>().notNull().default([]),
  donts: jsonb().$type<string[]>().notNull().default([]),
  examplePosts: jsonb().$type<string[]>().notNull().default([]),
  captionStyle: jsonb().$type<{ primaryColor?: string; highlightColor?: string; font?: string }>(),
  /** Writing principles distilled from style_examples (see src/style/playbook.ts). */
  stylePlaybook: jsonb().$type<StylePlaybook>(),
  stylePlaybookAt: timestamp({ withTimezone: true }),
  stylePlaybookExampleCount: integer().notNull().default(0),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const agentMemories = pgTable(
  'agent_memories',
  {
    id: id(),
    founderId: uuid()
      .notNull()
      .references(() => founders.id, { onDelete: 'cascade' }),
    text: text().notNull(),
    createdAt: createdAt(),
  },
  (t) => [index().on(t.founderId, t.createdAt)],
);
