/**
 * Buddy-initiated calls. The agent books a call (now or later) and the `voice-dial`
 * queue rings the founder: as a normal phone call (CALL_CHANNEL=phone, LiveKit outbound
 * SIP trunk; answered/missed is known synchronously), or on WhatsApp
 * (CALL_CHANNEL=whatsapp, LiveKit's WhatsApp connector, driven by Meta's `calls` webhooks):
 *
 *   scheduleCall → [delay] → dialScheduledCall → LiveKit dials Meta
 *   Meta `connect` (SDP answer) → connectWhatsAppCall → founder hears Buddy
 *   Meta ACCEPTED → answered | REJECTED / terminate-before-accept / no-answer → missed
 *
 * A missed or skipped call falls back to the existing browser call link.
 */
import { and, asc, count, eq, gt } from 'drizzle-orm';
import {
  AgentDispatchClient,
  ConnectorClient,
  RoomAgentDispatch,
  RoomServiceClient,
  SessionDescription,
  SipCallError,
  SipClient,
} from 'livekit-server-sdk';
import { db } from '../db/client.js';
import { scheduledCalls } from '../db/schema/index.js';
import { env, requireEnv } from '../env.js';
import { getFounder, updateFounder, type Founder } from '../founders/repository.js';
import { errMsg, logger } from '../logger.js';
import { enqueue, QUEUE } from '../queues/index.js';
import { graph } from '../whatsapp/graph-client.js';
import { isWindowOpen, sendCtaUrl } from '../whatsapp/outbound.js';
import type { WaCall, WaCallStatus } from '../whatsapp/webhook-parse.js';
import { callBlock, type CallBlock } from './call-guard.js';
import { ensureVoiceAgent } from './machine.js';
import { createVoiceSession, getVoiceSession, updateVoiceSession } from './sessions.js';

export type ScheduledCall = typeof scheduledCalls.$inferSelect;

/** How long WhatsApp rings before giving up. */
const RINGING_TIMEOUT_S = 45;
/** If no ACCEPTED arrives by then, treat the call as missed. */
const MISSED_CHECK_MS = (RINGING_TIMEOUT_S + 45) * 1000;
const VOICE_BOOT_TIMEOUT_MS = 120_000;

const livekitHost = () => requireEnv('LIVEKIT_URL');
const connector = () =>
  new ConnectorClient(
    livekitHost(),
    requireEnv('LIVEKIT_API_KEY'),
    requireEnv('LIVEKIT_API_SECRET'),
  );
const rooms = () =>
  new RoomServiceClient(
    livekitHost(),
    requireEnv('LIVEKIT_API_KEY'),
    requireEnv('LIVEKIT_API_SECRET'),
  );

const sip = () =>
  new SipClient(livekitHost(), requireEnv('LIVEKIT_API_KEY'), requireEnv('LIVEKIT_API_SECRET'));
const dispatcher = () =>
  new AgentDispatchClient(
    livekitHost(),
    requireEnv('LIVEKIT_API_KEY'),
    requireEnv('LIVEKIT_API_SECRET'),
  );

/** Without a WhatsApp token (local dev / tests) we skip Meta's live permission check. */
const liveMeta = () => Boolean(env.WHATSAPP_ACCESS_TOKEN) && env.NODE_ENV !== 'test';

export async function callsInLast24h(founderId: string, now = new Date()): Promise<number> {
  const [row] = await db
    .select({ n: count() })
    .from(scheduledCalls)
    .where(
      and(
        eq(scheduledCalls.founderId, founderId),
        gt(scheduledCalls.dialedAt, new Date(now.getTime() - 24 * 3600_000)),
      ),
    );
  return row?.n ?? 0;
}

export async function scheduleCall(input: {
  founderId: string;
  dueAt: Date;
  topic?: string | null;
  requested?: boolean;
}): Promise<ScheduledCall> {
  const [row] = await db
    .insert(scheduledCalls)
    .values({
      founderId: input.founderId,
      dueAt: input.dueAt,
      topic: input.topic ?? null,
      requested: input.requested ?? false,
    })
    .returning();
  await enqueue(
    QUEUE.voiceDial,
    'dial',
    { scheduledCallId: row!.id },
    {
      jobId: `dial-${row!.id}`,
      delay: Math.max(0, input.dueAt.getTime() - Date.now()),
      attempts: 1,
    },
  );
  logger.info({ founderId: input.founderId, id: row!.id, dueAt: input.dueAt }, '[calls] scheduled');
  return row!;
}

export async function listUpcomingCalls(founderId: string): Promise<ScheduledCall[]> {
  return db.query.scheduledCalls.findMany({
    where: and(eq(scheduledCalls.founderId, founderId), eq(scheduledCalls.status, 'pending')),
    orderBy: asc(scheduledCalls.dueAt),
    limit: 10,
  });
}

export async function cancelScheduledCall(founderId: string, id: string): Promise<boolean> {
  const rows = await db
    .update(scheduledCalls)
    .set({ status: 'cancelled', outcome: 'cancelled by agent' })
    .where(
      and(
        eq(scheduledCalls.id, id),
        eq(scheduledCalls.founderId, founderId),
        eq(scheduledCalls.status, 'pending'),
      ),
    )
    .returning({ id: scheduledCalls.id });
  // The delayed job stays queued; it sees the status and does nothing.
  return rows.length > 0;
}

async function waitForVoiceAgent(): Promise<boolean> {
  const deadline = Date.now() + VOICE_BOOT_TIMEOUT_MS;
  while (Date.now() < deadline) {
    if ((await ensureVoiceAgent()) === 'ready') return true;
    await new Promise((r) => setTimeout(r, 3_000));
  }
  return false;
}

/** Worker entry point for the `dial` job. */
export async function dialScheduledCall(id: string): Promise<void> {
  // Claim the row so a duplicate job can't ring twice.
  const [call] = await db
    .update(scheduledCalls)
    .set({ status: 'dialing' })
    .where(and(eq(scheduledCalls.id, id), eq(scheduledCalls.status, 'pending')))
    .returning();
  if (!call) return;
  const founder = await getFounder(call.founderId);
  if (!founder) return;

  const now = new Date();
  let block: CallBlock | 'meta_denied' | 'voice_unavailable' | null = callBlock(founder, now, {
    enabled: env.CALLING_ENABLED,
    callsLast24h: await callsInLast24h(founder.id, now),
    requested: call.requested,
  });

  if (!block && env.CALL_CHANNEL === 'whatsapp' && liveMeta()) {
    try {
      const permission = await graph.getCallPermission(founder.waId);
      if (!permission.canStartCall) {
        block = 'meta_denied';
        await updateFounder(founder.id, {
          callPermissionUntil: null,
          callPermissionPermanent: false,
        });
        logger.info({ founderId: founder.id, permission }, '[calls] Meta says we cannot call');
      }
    } catch (error) {
      logger.warn({ err: errMsg(error) }, '[calls] permission check failed, dialing anyway');
    }
  }
  if (!block && !(await waitForVoiceAgent())) block = 'voice_unavailable';

  if (block) {
    await db
      .update(scheduledCalls)
      .set({ status: 'skipped', outcome: block })
      .where(eq(scheduledCalls.id, call.id));
    logger.info({ founderId: founder.id, id: call.id, block }, '[calls] skipped');
    if (block !== 'founder_inactive') await sendFallbackLink(founder, call.topic, 'skipped');
    return;
  }

  const { session } = await createVoiceSession(founder.id, call.topic ?? undefined);
  if (env.CALL_CHANNEL === 'phone') return dialPhone(call, founder, session);
  await updateVoiceSession(session.id, { via: 'whatsapp' });
  try {
    const res = await connector().dialWhatsAppCall({
      whatsappPhoneNumberId: requireEnv('WHATSAPP_PHONE_NUMBER_ID'),
      whatsappToPhoneNumber: founder.waId,
      whatsappApiKey: requireEnv('WHATSAPP_ACCESS_TOKEN'),
      whatsappCloudApiVersion: env.META_GRAPH_API_VERSION.replace(/^v/, ''),
      whatsappBizOpaqueCallbackData: call.id,
      roomName: session.roomName,
      agents: [
        new RoomAgentDispatch({
          agentName: env.LIVEKIT_AGENT_NAME,
          metadata: JSON.stringify({ voiceSessionId: session.id }),
        }),
      ],
      participantIdentity: `founder-${founder.id}`,
      participantName: founder.name ?? 'Founder',
      ringingTimeout: RINGING_TIMEOUT_S,
    });
    await db
      .update(scheduledCalls)
      .set({ whatsappCallId: res.whatsappCallId, voiceSessionId: session.id, dialedAt: new Date() })
      .where(eq(scheduledCalls.id, call.id));
    await enqueue(
      QUEUE.voiceDial,
      'missed-check',
      { scheduledCallId: call.id },
      { jobId: `missed-check-${call.id}`, delay: MISSED_CHECK_MS, attempts: 1 },
    );
    logger.info(
      { founderId: founder.id, id: call.id, whatsappCallId: res.whatsappCallId },
      '[calls] ringing',
    );
  } catch (error) {
    logger.error({ err: errMsg(error), id: call.id }, '[calls] dial failed');
    await db
      .update(scheduledCalls)
      .set({
        status: 'skipped',
        outcome: `dial failed: ${errMsg(error)}`,
        voiceSessionId: session.id,
      })
      .where(eq(scheduledCalls.id, call.id));
    await endSession(session.id, session.roomName);
    await sendFallbackLink(founder, call.topic, 'skipped');
  }
}

/** Worker entry point for the `missed-check` job: still not answered → missed. */
export async function checkMissedCall(id: string): Promise<void> {
  const call = await db.query.scheduledCalls.findFirst({ where: eq(scheduledCalls.id, id) });
  if (call?.status === 'dialing') await markMissed(call, 'no answer');
}

async function findCall(callId: string, opaque?: string): Promise<ScheduledCall | undefined> {
  const byCallId = await db.query.scheduledCalls.findFirst({
    where: eq(scheduledCalls.whatsappCallId, callId),
  });
  if (byCallId || !opaque) return byCallId;
  // The connect webhook can race the dial response that stores the call id.
  return db.query.scheduledCalls.findFirst({ where: eq(scheduledCalls.id, opaque) });
}

/** Meta `calls` webhook: connect (SDP answer) and terminate. */
export async function handleCallEvent(event: WaCall): Promise<void> {
  if (event.direction && event.direction !== 'BUSINESS_INITIATED') {
    // Founders calling the business number are not handled (yet); Meta keeps ringing until timeout.
    logger.info({ callId: event.id, event: event.event }, '[calls] ignoring user-initiated call');
    return;
  }
  const call = await findCall(event.id, event.biz_opaque_callback_data);
  if (!call) {
    logger.warn({ callId: event.id, event: event.event }, '[calls] unknown call');
    return;
  }

  if (event.event === 'connect') {
    if (!event.session?.sdp) return;
    await connector().connectWhatsAppCall(
      event.id,
      new SessionDescription({ type: event.session.sdp_type ?? 'answer', sdp: event.session.sdp }),
    );
    return;
  }

  if (event.event === 'terminate') {
    if (call.status === 'dialing') {
      // Ended before it was ever accepted.
      await markMissed(call, `terminated (${event.status ?? 'unknown'})`);
    } else if (call.voiceSessionId) {
      // A normal hang-up: close the room so the agent wraps up and the summary goes out.
      const vs = await getVoiceSession(call.voiceSessionId);
      if (vs) await deleteRoom(vs.roomName);
    }
  }
}

/** Meta `calls` webhook status for business-initiated calls. */
export async function handleCallStatus(status: WaCallStatus): Promise<void> {
  const call = await findCall(status.id, status.biz_opaque_callback_data);
  if (!call) return;
  const s = status.status.toUpperCase();
  if (s === 'ACCEPTED') {
    await markAnswered(call);
  } else if (s === 'REJECTED') {
    await markMissed(call, 'declined');
  }
}

async function markAnswered(call: ScheduledCall) {
  const rows = await db
    .update(scheduledCalls)
    .set({ status: 'answered', answeredAt: new Date() })
    .where(and(eq(scheduledCalls.id, call.id), eq(scheduledCalls.status, 'dialing')))
    .returning({ id: scheduledCalls.id });
  if (!rows.length) return;
  await updateFounder(call.founderId, { missedCallStreak: 0 });
  if (call.voiceSessionId) await updateVoiceSession(call.voiceSessionId, { joinedAt: new Date() });
  logger.info({ founderId: call.founderId, id: call.id }, '[calls] answered');
}

/**
 * Normal phone call through the LiveKit outbound SIP trunk. Blocks until the founder
 * picks up (or it fails), then sends the agent in, so the greeting isn't lost to ringing.
 */
async function dialPhone(
  call: ScheduledCall,
  founder: Founder,
  session: { id: string; roomName: string },
) {
  await updateVoiceSession(session.id, { via: 'phone' });
  const dialing = { ...call, voiceSessionId: session.id };
  await db
    .update(scheduledCalls)
    .set({ voiceSessionId: session.id, dialedAt: new Date() })
    .where(eq(scheduledCalls.id, call.id));
  try {
    logger.info({ founderId: founder.id, id: call.id }, '[calls] ringing (phone)');
    await sip().createSipParticipant(
      requireEnv('LIVEKIT_SIP_TRUNK_ID'),
      `+${founder.waId}`,
      session.roomName,
      {
        fromNumber: env.CALL_FROM_NUMBER || undefined,
        participantIdentity: `founder-${founder.id}`,
        participantName: founder.name ?? 'Founder',
        ringingTimeout: RINGING_TIMEOUT_S,
        waitUntilAnswered: true,
        timeout: RINGING_TIMEOUT_S + 15,
      },
    );
  } catch (error) {
    if (error instanceof SipCallError) {
      // Busy, declined, no answer, unreachable…
      const reason = `sip ${error.sipStatusCode ?? '?'} ${error.sipStatus ?? ''}`.trim();
      return markMissed(dialing, reason);
    }
    logger.error({ err: errMsg(error), id: call.id }, '[calls] phone dial failed');
    await db
      .update(scheduledCalls)
      .set({ status: 'skipped', outcome: `dial failed: ${errMsg(error)}` })
      .where(eq(scheduledCalls.id, call.id));
    await endSession(session.id, session.roomName);
    await sendFallbackLink(founder, call.topic, 'skipped');
    return;
  }
  await dispatcher().createDispatch(session.roomName, env.LIVEKIT_AGENT_NAME, {
    metadata: JSON.stringify({ voiceSessionId: session.id }),
  });
  await markAnswered(dialing);
}

async function markMissed(call: ScheduledCall, reason: string) {
  const rows = await db
    .update(scheduledCalls)
    .set({ status: 'missed', outcome: reason })
    .where(and(eq(scheduledCalls.id, call.id), eq(scheduledCalls.status, 'dialing')))
    .returning({ id: scheduledCalls.id });
  if (!rows.length) return;
  const founder = await getFounder(call.founderId);
  if (!founder) return;
  await updateFounder(founder.id, { missedCallStreak: founder.missedCallStreak + 1 });
  if (call.voiceSessionId) {
    const vs = await getVoiceSession(call.voiceSessionId);
    if (vs) await endSession(vs.id, vs.roomName);
  }
  logger.info({ founderId: founder.id, id: call.id, reason }, '[calls] missed');
  await sendFallbackLink(founder, call.topic, 'missed');
}

async function deleteRoom(roomName: string) {
  await rooms()
    .deleteRoom(roomName)
    .catch((error) => logger.debug({ err: errMsg(error), roomName }, '[calls] deleteRoom'));
}

/** Close an unused room; the dispatched agent leaves and records the session as ended. */
async function endSession(voiceSessionId: string, roomName: string) {
  await deleteRoom(roomName);
  await updateVoiceSession(voiceSessionId, { endedAt: new Date() });
}

/** The call didn't happen: offer the browser link instead (only possible inside the 24h window). */
async function sendFallbackLink(founder: Founder, topic: string | null, why: 'missed' | 'skipped') {
  if (!isWindowOpen(founder)) {
    logger.info({ founderId: founder.id, why }, '[calls] window closed, no fallback link sent');
    return;
  }
  const about = topic ? ` about ${topic}` : '';
  const body =
    why === 'missed'
      ? `Tried to call you${about} 📞 Tap below whenever you're free and we'll jump in.`
      : `Wanted to call you${about}, but couldn't ring you right now. Tap below whenever you're free.`;
  try {
    const { url } = await createVoiceSession(founder.id, topic ?? undefined);
    await sendCtaUrl(founder, body, 'Start call', url);
  } catch (error) {
    logger.warn({ err: errMsg(error), founderId: founder.id }, '[calls] fallback link failed');
  }
}
