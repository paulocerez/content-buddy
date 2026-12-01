import { mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { and, desc, eq, isNull } from 'drizzle-orm';
import { db } from '../db/client.js';
import { checkins, mediaAssets, waMessages, waWebhookEvents } from '../db/schema/index.js';
import { env } from '../env.js';
import {
  createFounder,
  getFounderByWaId,
  updateFounder,
  type Founder,
} from '../founders/repository.js';
import { transcribe } from '../lib/deepgram.js';
import { errMsg, logger } from '../logger.js';
import { enqueueAgentTurn } from '../queues/index.js';
import { extFromMime, mediaKey, storage } from '../storage/index.js';
import { probe } from '../video/ffmpeg.js';
import { handleCallEvent, handleCallStatus } from '../voice/calls.js';
import { graph } from './graph-client.js';
import { markReadWithTyping } from './outbound.js';
import {
  CALL_CONSENT_NO,
  CALL_CONSENT_YES,
  classifyMessage,
  parseCallPermissionReply,
  type WaInboundMessage,
  type WaStatus,
  type WebhookEvent,
} from './webhook-parse.js';

/** Insert into the dedupe log. Returns false if the event was already seen. */
export async function recordWebhookEvent(key: string, payload: unknown): Promise<boolean> {
  const rows = await db
    .insert(waWebhookEvents)
    .values({ eventKey: key, payload })
    .onConflictDoNothing()
    .returning({ id: waWebhookEvents.id });
  return rows.length > 0;
}

export async function markWebhookEventProcessed(key: string, error?: string) {
  await db
    .update(waWebhookEvents)
    .set({ processedAt: new Date(), error: error ?? null })
    .where(eq(waWebhookEvents.eventKey, key));
}

export async function handleWebhookEvent(event: WebhookEvent): Promise<void> {
  if (event.kind === 'status') return handleStatus(event.status);
  if (event.kind === 'call') return handleCallEvent(event.call);
  if (event.kind === 'call_status') return handleCallStatus(event.status);
  return handleMessage(event.message, event.profileName);
}

async function handleStatus(status: WaStatus) {
  const now = new Date();
  const patch: Partial<typeof waMessages.$inferInsert> = {};
  if (status.status === 'delivered')
    Object.assign(patch, { status: 'delivered', deliveredAt: now });
  else if (status.status === 'read') Object.assign(patch, { status: 'read', readAt: now });
  else if (status.status === 'failed')
    Object.assign(patch, {
      status: 'failed',
      error: status.errors?.map((e) => `${e.code}: ${e.message ?? e.title}`).join('; ') ?? 'failed',
    });
  else return;
  await db.update(waMessages).set(patch).where(eq(waMessages.providerMessageId, status.id));
}

function allowlisted(waId: string): boolean {
  return env.FOUNDER_ALLOWLIST.split(',')
    .map((s) => s.trim().replace(/^\+/, ''))
    .filter(Boolean)
    .includes(waId);
}

/** Find or admit the sender. Unless OPEN_SIGNUP is on, unknown non-allowlisted numbers get one polite reply. */
async function resolveFounder(waId: string, profileName?: string): Promise<Founder | null> {
  const existing = await getFounderByWaId(waId);
  if (existing) {
    if (existing.status === 'invited') {
      return (
        (await updateFounder(existing.id, {
          status: 'onboarding',
          name: existing.name ?? profileName,
        })) ?? existing
      );
    }
    return existing;
  }
  if (env.OPEN_SIGNUP || allowlisted(waId)) {
    return createFounder({ waId, name: profileName, status: 'onboarding' });
  }
  const alreadyReplied = await db.query.waMessages.findFirst({
    where: and(eq(waMessages.waId, waId), eq(waMessages.direction, 'outbound')),
  });
  if (!alreadyReplied) {
    await db.insert(waMessages).values({
      waId,
      direction: 'outbound',
      type: 'text',
      status: 'sent',
      textBody: 'invite-only notice',
    });
    if (env.WHATSAPP_ACCESS_TOKEN) {
      await graph
        .sendText({
          to: waId,
          text: "Hi! Content Buddy is invite-only right now. Ask the person who told you about it for an invite and we'll get you set up.",
        })
        .catch((error) => logger.warn({ err: errMsg(error) }, '[inbound] invite notice failed'));
    }
  }
  return null;
}

async function handleMessage(message: WaInboundMessage, profileName?: string) {
  const founder = await resolveFounder(message.from, profileName);
  if (!founder) {
    logger.info({ waId: message.from }, '[inbound] message from unknown number ignored');
    return;
  }

  const resolved = classifyMessage(message);
  void markReadWithTyping(message.id);

  let mediaAssetId: string | null = null;
  let transcription: string | null = null;
  let type = resolved.kind;
  let textBody = resolved.text;

  if (resolved.media) {
    try {
      const ingested = await ingestMedia(founder.id, resolved.kind, resolved.media, message.id);
      mediaAssetId = ingested.assetId;
      transcription = ingested.transcription;
    } catch (error) {
      logger.warn({ err: errMsg(error), messageId: message.id }, '[inbound] media ingest failed');
      type = 'unsupported';
      textBody = `[${resolved.kind} could not be downloaded]${resolved.text ? ` ${resolved.text}` : ''}`;
    }
  }

  const inserted = await db
    .insert(waMessages)
    .values({
      founderId: founder.id,
      waId: founder.waId,
      providerMessageId: message.id,
      contextProviderMessageId: message.context?.id,
      direction: 'inbound',
      type,
      status: 'received',
      textBody,
      interactiveId: resolved.interactiveId,
      mediaAssetId,
      transcription,
      rawPayload: message,
    })
    .onConflictDoNothing()
    .returning({ id: waMessages.id });
  if (inserted.length === 0) return; // duplicate delivery

  const now = new Date();
  // WhatsApp's own permission prompt, or our phone-call consent buttons (CALL_CHANNEL=phone).
  const permission =
    parseCallPermissionReply(message) ??
    (resolved.interactiveId === CALL_CONSENT_YES
      ? { accepted: true, permanent: true, expiresAt: null }
      : resolved.interactiveId === CALL_CONSENT_NO
        ? { accepted: false, permanent: false, expiresAt: null }
        : null);
  await updateFounder(founder.id, {
    lastInboundAt: now,
    ...(permission
      ? permission.accepted
        ? {
            callPermissionUntil: permission.expiresAt,
            callPermissionPermanent: permission.permanent,
            callPermissionDeclinedAt: null,
            missedCallStreak: 0,
          }
        : {
            callPermissionUntil: null,
            callPermissionPermanent: false,
            callPermissionDeclinedAt: now,
          }
      : {}),
  });
  await markLatestCheckinResponded(founder.id, now);
  await enqueueAgentTurn(founder.id);
}

async function markLatestCheckinResponded(founderId: string, at: Date) {
  const latest = await db.query.checkins.findFirst({
    where: and(eq(checkins.founderId, founderId), isNull(checkins.respondedAt)),
    orderBy: desc(checkins.createdAt),
  });
  if (latest?.sentAt && at.getTime() - latest.sentAt.getTime() < 36 * 3600_000) {
    await db.update(checkins).set({ respondedAt: at }).where(eq(checkins.id, latest.id));
  }
}

const KIND_TO_MEDIA: Record<string, (typeof mediaAssets.$inferInsert)['kind']> = {
  image: 'image',
  audio: 'audio',
  video: 'raw_video',
  document: 'document',
};

async function ingestMedia(
  founderId: string,
  kind: string,
  media: { id: string; mimeType?: string; filename?: string },
  waMessageId: string,
): Promise<{ assetId: string; transcription: string | null }> {
  const meta = await graph.getMediaMetadata(media.id);
  const { buffer, mimeType: downloadedMime } = await graph.downloadMedia(meta.url);
  const mimeType = media.mimeType?.split(';')[0] ?? downloadedMime;
  const key = mediaKey(founderId, extFromMime(mimeType));
  await storage().put(key, buffer, mimeType);

  let durationSec: number | null = null;
  let width: number | null = null;
  let height: number | null = null;
  if (kind === 'video' || kind === 'audio') {
    const tmp = path.join(
      env.WORK_DIR,
      'ingest',
      `${crypto.randomUUID()}.${extFromMime(mimeType)}`,
    );
    await mkdir(path.dirname(tmp), { recursive: true });
    await writeFile(tmp, buffer);
    try {
      const p = await probe(tmp);
      durationSec = p.durationSec;
      width = p.width;
      height = p.height;
    } catch (error) {
      logger.warn({ err: errMsg(error) }, '[inbound] probe failed');
    } finally {
      await rm(tmp, { force: true });
    }
  }

  // Voice notes are transcribed immediately so the agent can read them.
  const transcript = kind === 'audio' ? await transcribe(buffer, mimeType) : null;

  const [asset] = await db
    .insert(mediaAssets)
    .values({
      founderId,
      kind: KIND_TO_MEDIA[kind] ?? 'document',
      storagePath: key,
      mimeType,
      filename: media.filename,
      sizeBytes: buffer.length,
      durationSec,
      width,
      height,
      transcriptText: transcript?.text ?? null,
      transcriptWords: transcript?.words ?? null,
      sourceWaMessageId: waMessageId,
    })
    .returning({ id: mediaAssets.id });
  return { assetId: asset!.id, transcription: transcript?.text ?? null };
}
