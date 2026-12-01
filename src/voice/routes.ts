import path from 'node:path';
import { Router } from 'express';
import { AccessToken, RoomAgentDispatch, RoomConfiguration } from 'livekit-server-sdk';
import { env, requireEnv } from '../env.js';
import { getFounder, updateFounder } from '../founders/repository.js';
import { ensureVoiceAgent } from './machine.js';
import { findJoinableSession, updateVoiceSession } from './sessions.js';

export const voiceRouter = Router();

voiceRouter.get('/call/:token', async (req, res) => {
  const session = await findJoinableSession(req.params.token);
  if (!session) {
    return res
      .status(410)
      .send(
        'This call link has expired or was already used. Ask Content Buddy on WhatsApp for a new one.',
      );
  }
  res.sendFile(path.resolve('public/call.html'));
});

/** Mint a LiveKit token for the founder and dispatch the ideation agent into the room. */
voiceRouter.post('/call/:token/join', async (req, res) => {
  const session = await findJoinableSession(req.params.token);
  if (!session) return res.sendStatus(410);
  if (session.joinedAt && Date.now() - session.joinedAt.getTime() > 5 * 60_000) {
    // Single-use: allow quick rejoins (refresh / flaky network) but not link sharing later on.
    return res.sendStatus(410);
  }
  const founder = await getFounder(session.founderId);
  if (!founder) return res.sendStatus(404);

  // The voice machine is stopped when idle; boot it and let the page poll until it's ready.
  if ((await ensureVoiceAgent()) === 'starting') {
    return res.status(202).json({ status: 'starting', founderName: founder.name });
  }

  const at = new AccessToken(requireEnv('LIVEKIT_API_KEY'), requireEnv('LIVEKIT_API_SECRET'), {
    identity: `founder-${founder.id}`,
    name: founder.name ?? 'Founder',
    ttl: '1h',
  });
  at.addGrant({ roomJoin: true, room: session.roomName, canPublish: true, canSubscribe: true });
  at.roomConfig = new RoomConfiguration({
    agents: [
      new RoomAgentDispatch({
        agentName: env.LIVEKIT_AGENT_NAME,
        metadata: JSON.stringify({ voiceSessionId: session.id }),
      }),
    ],
  });

  if (!session.joinedAt) await updateVoiceSession(session.id, { joinedAt: new Date() });
  // Joining via link shows they're around again: let Buddy ring them next time.
  if (founder.missedCallStreak > 0) await updateFounder(founder.id, { missedCallStreak: 0 });
  res.json({
    url: requireEnv('LIVEKIT_URL'),
    token: await at.toJwt(),
    founderName: founder.name,
    topic: session.topic,
  });
});
