import { and, count, eq, gte, inArray, ne } from 'drizzle-orm';
import { db } from '../db/client.js';
import { waMessages } from '../db/schema/index.js';
import { env } from '../env.js';
import type { Founder } from '../founders/repository.js';
import { errMsg, logger } from '../logger.js';
import { redis } from '../queues/redis.js';
import { sendText } from './outbound.js';

/**
 * Meta gives each business number 1,000 free service (non-template) messages per
 * calendar month, shared by all founders. The founder whose conversation produces the
 * FREE_TIER_ALERT_THRESHOLD-th one gets a single WhatsApp alert for that month.
 */
export const FREE_SERVICE_MESSAGES_PER_MONTH = 1000;

/** UTC month start. Meta resets in the account's timezone; UTC is close enough for an early warning. */
export function monthStart(now = new Date()): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
}

export function monthKey(now = new Date()): string {
  return now.toISOString().slice(0, 7);
}

/** Free-form bot messages accepted by Meta this month (templates are billed separately). */
export async function countServiceMessagesThisMonth(now = new Date()): Promise<number> {
  const [row] = await db
    .select({ n: count() })
    .from(waMessages)
    .where(
      and(
        eq(waMessages.direction, 'outbound'),
        ne(waMessages.type, 'template'),
        inArray(waMessages.status, ['sent', 'delivered', 'read']),
        gte(waMessages.sentAt, monthStart(now)),
      ),
    );
  return row?.n ?? 0;
}

let checking = false;

type Recipient = Pick<Founder, 'id' | 'waId' | 'lastInboundAt'>;

/**
 * Called after each successful free-form send to `founder`. Cheap no-op until the
 * threshold is reached. The founder's 24h window is open (we just sent free-form),
 * so the alert can go as plain text.
 */
export async function checkFreeTierUsage(founder: Recipient, now = new Date()): Promise<void> {
  if (env.FREE_TIER_ALERT_THRESHOLD <= 0 || checking) return;
  checking = true;
  try {
    const sent = await countServiceMessagesThisMonth(now);
    if (sent < env.FREE_TIER_ALERT_THRESHOLD) return;

    // One alert per month across all processes. Claimed before sending so the alert
    // itself (also a service message) can't trigger a second one.
    const key = `usage-alert:free-tier:${monthKey(now)}`;
    const claimed = await redis().set(key, String(sent), 'EX', 40 * 24 * 3600, 'NX');
    if (claimed !== 'OK') return;

    try {
      await sendAlert(founder, sent, monthKey(now));
    } catch (error) {
      await redis().del(key); // retry on the next send
      throw error;
    }
  } catch (error) {
    logger.error({ err: errMsg(error) }, '[usage-alert] free-tier check failed');
  } finally {
    checking = false;
  }
}

async function sendAlert(founder: Recipient, sent: number, month: string) {
  const remaining = Math.max(FREE_SERVICE_MESSAGES_PER_MONTH - sent, 0);
  await sendText(
    founder,
    `⚠️ Usage alert: Content Buddy has sent ${sent} free-tier WhatsApp messages in ${month}. ` +
      `About ${remaining} of Meta's ${FREE_SERVICE_MESSAGES_PER_MONTH} free messages are left; ` +
      `after that each reply is billed.`,
  );
  logger.warn({ founderId: founder.id, sent, month }, '[usage-alert] free-tier alert sent');
}
