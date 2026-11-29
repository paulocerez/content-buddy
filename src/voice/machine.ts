/**
 * On-demand voice agent. The `voice` Fly machine stays stopped until a call is
 * requested; the web app starts it via the Fly Machines API and waits for the agent's
 * readiness heartbeat in Redis. The agent stops itself after a quiet period
 * (see VOICE_IDLE_SHUTDOWN_MS in agent.ts).
 */
import { env } from '../env.js';
import { errMsg, logger } from '../logger.js';
import { redis } from '../queues/redis.js';

export const VOICE_READY_KEY = 'voice-agent:ready';
/** Heartbeat interval and TTL: the key expires shortly after the agent stops. */
export const VOICE_HEARTBEAT_MS = 10_000;
export const VOICE_READY_TTL_S = 30;

export type VoiceAgentState = 'ready' | 'starting';

interface FlyMachine {
  id: string;
  state: string;
  config?: { metadata?: Record<string, string> };
}

const FLY_API = 'https://api.machines.dev/v1';

/** On Fly with a token: manage the voice machine. Otherwise (local dev) assume it's running. */
function flyConfigured(): boolean {
  return Boolean(env.FLY_API_TOKEN && env.FLY_APP_NAME);
}

async function flyFetch(path: string, init: RequestInit = {}) {
  const res = await fetch(`${FLY_API}/apps/${env.FLY_APP_NAME}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${env.FLY_API_TOKEN}`, 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Fly API ${init.method ?? 'GET'} ${path}: ${res.status}`);
  return res;
}

export async function isVoiceAgentReady(): Promise<boolean> {
  return (await redis().exists(VOICE_READY_KEY)) === 1;
}

let lastStartAt = 0;

/** Start any stopped voice machine. Throttled so a polling client doesn't spam the API. */
async function startVoiceMachines() {
  if (Date.now() - lastStartAt < 15_000) return;
  lastStartAt = Date.now();
  const machines = (await (await flyFetch('/machines')).json()) as FlyMachine[];
  const voice = machines.filter((m) => m.config?.metadata?.fly_process_group === 'voice');
  if (voice.length === 0) {
    logger.warn('[voice] no voice machine exists; run `fly scale count voice=1`');
    return;
  }
  for (const m of voice) {
    if (m.state === 'started' || m.state === 'starting') continue;
    await flyFetch(`/machines/${m.id}/start`, { method: 'POST' });
    logger.info({ machineId: m.id, from: m.state }, '[voice] starting voice machine');
  }
}

/** Ensure the voice agent is up. Returns 'starting' while it boots; never throws. */
export async function ensureVoiceAgent(): Promise<VoiceAgentState> {
  if (!flyConfigured()) return 'ready';
  try {
    if (await isVoiceAgentReady()) return 'ready';
    await startVoiceMachines();
  } catch (error) {
    logger.error({ err: errMsg(error) }, '[voice] could not start voice machine');
  }
  return 'starting';
}

/** Called by the voice agent process: advertise readiness until the process exits. */
export function startReadinessHeartbeat(): () => void {
  const beat = () =>
    redis()
      .set(VOICE_READY_KEY, new Date().toISOString(), 'EX', VOICE_READY_TTL_S)
      .catch((error) => logger.warn({ err: errMsg(error) }, '[voice] heartbeat failed'));
  void beat();
  const timer = setInterval(beat, VOICE_HEARTBEAT_MS);
  timer.unref();
  return () => {
    clearInterval(timer);
    void redis()
      .del(VOICE_READY_KEY)
      .catch(() => undefined);
  };
}
