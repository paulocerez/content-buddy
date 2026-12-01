import { eq } from 'drizzle-orm';
import { db } from '../db/client.js';
import { waMessages } from '../db/schema/index.js';
import { env } from '../env.js';
import type { Founder } from '../founders/repository.js';
import { errMsg, logger } from '../logger.js';
import { graph, type GraphSendMessageResponse, type ReplyButton } from './graph-client.js';
import { bodyComponents, TEMPLATES, type TemplateKey } from './templates.js';
import { checkFreeTierUsage } from './usage-alert.js';
import { computeWhatsAppWindow } from './window.js';

export class WhatsAppWindowClosedError extends Error {
  constructor() {
    super('WhatsApp 24h window is closed; a template is required');
    this.name = 'WhatsAppWindowClosedError';
  }
}

type Recipient = Pick<Founder, 'id' | 'waId' | 'lastInboundAt'>;

export interface SendOpts {
  /** 'agent' for conversational replies; anything else is surfaced to the agent next turn. */
  sentBy?: 'agent' | 'system';
}

/** Without a token we log instead of calling Meta — handy for local dev. */
const dryRun = () => !env.WHATSAPP_ACCESS_TOKEN || env.NODE_ENV === 'test';

export function isWindowOpen(founder: Pick<Founder, 'lastInboundAt'>): boolean {
  return computeWhatsAppWindow(founder.lastInboundAt).isOpen;
}

function assertWindow(founder: Recipient) {
  if (!isWindowOpen(founder)) throw new WhatsAppWindowClosedError();
}

async function record(
  founder: Recipient,
  type: (typeof waMessages.$inferInsert)['type'],
  textBody: string | null,
  fn: () => Promise<GraphSendMessageResponse>,
  extra: Partial<typeof waMessages.$inferInsert> = {},
) {
  const [row] = await db
    .insert(waMessages)
    .values({
      founderId: founder.id,
      waId: founder.waId,
      direction: 'outbound',
      type,
      status: 'pending',
      textBody,
      sentBy: 'system',
      ...extra,
    })
    .returning({ id: waMessages.id });
  try {
    if (dryRun()) {
      logger.info({ to: founder.waId, type, text: textBody }, '[whatsapp:dry-run] outbound');
      await db
        .update(waMessages)
        .set({ status: 'sent', sentAt: new Date() })
        .where(eq(waMessages.id, row!.id));
      return null;
    }
    const res = await fn();
    await db
      .update(waMessages)
      .set({ status: 'sent', sentAt: new Date(), providerMessageId: res.messages?.[0]?.id ?? null })
      .where(eq(waMessages.id, row!.id));
    // Free-form messages count toward Meta's free monthly tier; templates are billed separately.
    if (type !== 'template') void checkFreeTierUsage(founder);
    return res.messages?.[0]?.id ?? null;
  } catch (error) {
    await db
      .update(waMessages)
      .set({ status: 'failed', error: errMsg(error) })
      .where(eq(waMessages.id, row!.id));
    throw error;
  }
}

const MAX_TEXT = 3800;

/** Split long text on paragraph, then sentence boundaries, under WhatsApp's 4096 limit. */
export function chunkText(text: string, max = MAX_TEXT): string[] {
  const trimmed = text.trim();
  if (trimmed.length <= max) return trimmed ? [trimmed] : [];
  const chunks: string[] = [];
  let current = '';
  const push = () => {
    if (current.trim()) chunks.push(current.trim());
    current = '';
  };
  for (const para of trimmed.split(/\n{2,}/)) {
    if ((current + '\n\n' + para).length <= max) {
      current = current ? `${current}\n\n${para}` : para;
      continue;
    }
    push();
    if (para.length <= max) {
      current = para;
      continue;
    }
    for (const sentence of para.split(/(?<=[.!?])\s+/)) {
      if ((current + ' ' + sentence).length > max) push();
      current = current ? `${current} ${sentence}` : sentence.slice(0, max);
    }
  }
  push();
  return chunks;
}

export async function sendText(founder: Recipient, text: string, opts: SendOpts = {}) {
  assertWindow(founder);
  const ids: (string | null)[] = [];
  for (const chunk of chunkText(text)) {
    ids.push(
      await record(
        founder,
        'text',
        chunk,
        () => graph.sendText({ to: founder.waId, text: chunk }),
        {
          sentBy: opts.sentBy ?? 'system',
        },
      ),
    );
  }
  return ids;
}

export async function sendButtons(
  founder: Recipient,
  body: string,
  buttons: ReplyButton[],
  opts: SendOpts & { footer?: string } = {},
) {
  assertWindow(founder);
  const label = `${body}\n[buttons: ${buttons.map((b) => `${b.title} (${b.id})`).join(', ')}]`;
  return record(
    founder,
    'interactive',
    label,
    () => graph.sendButtons({ to: founder.waId, body, buttons, footer: opts.footer }),
    { sentBy: opts.sentBy ?? 'system' },
  );
}

export async function sendCtaUrl(
  founder: Recipient,
  body: string,
  buttonText: string,
  url: string,
  opts: SendOpts = {},
) {
  assertWindow(founder);
  return record(
    founder,
    'interactive',
    `${body}\n${url}`,
    () => graph.sendCtaUrl({ to: founder.waId, body, buttonText, url }),
    { sentBy: opts.sentBy ?? 'system' },
  );
}

/** Ask the founder for permission to ring them on WhatsApp. Inside the 24h window only. */
export async function sendCallPermissionRequest(
  founder: Recipient,
  body: string,
  opts: SendOpts = {},
) {
  assertWindow(founder);
  return record(
    founder,
    'interactive',
    `${body}\n[call permission request]`,
    () => graph.sendCallPermissionRequest({ to: founder.waId, body }),
    { sentBy: opts.sentBy ?? 'system' },
  );
}

export async function sendVideo(
  founder: Recipient,
  video: { buffer: Buffer; mimeType: string; filename: string },
  caption: string,
  mediaAssetId?: string,
) {
  assertWindow(founder);
  return record(
    founder,
    'video',
    caption,
    async () => {
      const mediaId = await graph.uploadMedia(video);
      return graph.sendMedia({ to: founder.waId, type: 'video', mediaId, caption });
    },
    { mediaAssetId },
  );
}

/** Templates work regardless of the 24h window. */
export async function sendTemplate(founder: Recipient, key: TemplateKey, params: string[]) {
  const spec = TEMPLATES[key];
  return record(founder, 'template', `[template:${spec.name}] ${params.join(' | ')}`, () =>
    graph.sendTemplate({
      to: founder.waId,
      templateName: spec.name,
      languageCode: env.WHATSAPP_TEMPLATE_LANGUAGE,
      components: bodyComponents(params),
    }),
  );
}

/**
 * Send free text when the window is open; otherwise fall back to a template.
 * Returns which path was used.
 */
export async function sendTextOrTemplate(
  founder: Recipient,
  text: string,
  fallback: { key: TemplateKey; params: string[] },
): Promise<'text' | 'template'> {
  if (isWindowOpen(founder)) {
    await sendText(founder, text);
    return 'text';
  }
  await sendTemplate(founder, fallback.key, fallback.params);
  return 'template';
}

export async function markReadWithTyping(providerMessageId: string) {
  if (dryRun()) return;
  await graph.markRead(providerMessageId, true).catch((error) => {
    logger.debug({ err: errMsg(error) }, '[whatsapp] markRead failed');
  });
}
