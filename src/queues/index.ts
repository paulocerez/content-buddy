import { Queue, type JobsOptions } from 'bullmq';
import { redisOptions } from './redis.js';

export const QUEUE = {
  inbound: 'wa-inbound',
  agentTurn: 'agent-turn',
  video: 'video',
  checkins: 'checkins',
  voicePost: 'voice-post',
  style: 'style',
  voiceDial: 'voice-dial',
} as const;

export type QueueName = (typeof QUEUE)[keyof typeof QUEUE];

const queues = new Map<QueueName, Queue>();

export function queue(name: QueueName): Queue {
  let q = queues.get(name);
  if (!q) {
    q = new Queue(name, {
      connection: redisOptions(false),
      defaultJobOptions: { removeOnComplete: 1000, removeOnFail: 5000 },
    });
    queues.set(name, q);
  }
  return q;
}

export async function enqueue(name: QueueName, jobName: string, data: unknown, opts?: JobsOptions) {
  return queue(name).add(jobName, data, opts);
}

export async function closeQueues() {
  await Promise.all([...queues.values()].map((q) => q.close()));
}

/** Debounce window that folds a burst of WhatsApp messages into one agent turn. */
export const AGENT_DEBOUNCE_MS = 6_000;

export function enqueueAgentTurn(founderId: string, delay = AGENT_DEBOUNCE_MS) {
  // Same jobId while a turn is pending = no-op, so bursts collapse. attempts: 1
  // because a retried turn could message the founder twice.
  return enqueue(
    QUEUE.agentTurn,
    'turn',
    { founderId },
    { jobId: `turn-${founderId}`, delay, attempts: 1, removeOnComplete: true, removeOnFail: true },
  );
}

/** Wait for a burst of pasted example posts to finish before re-distilling. */
export const STYLE_DISTILL_DEBOUNCE_MS = 90_000;

export async function enqueueStyleDistill(founderId: string, delay = STYLE_DISTILL_DEBOUNCE_MS) {
  // Same jobId while one is pending = no-op, so a burst of examples yields one distill.
  // An immediate request (delay 0) promotes a pending delayed job instead.
  const jobId = `style-${founderId}`;
  if (delay === 0) {
    const existing = await queue(QUEUE.style).getJob(jobId);
    if (existing && (await existing.isDelayed())) {
      await existing.promote();
      return existing;
    }
  }
  return enqueue(
    QUEUE.style,
    'distill',
    { founderId },
    {
      jobId,
      delay,
      attempts: 2,
      backoff: { type: 'exponential', delay: 30_000 },
      removeOnComplete: true,
      removeOnFail: true,
    },
  );
}
