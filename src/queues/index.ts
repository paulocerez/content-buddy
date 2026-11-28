import { Queue, type JobsOptions } from 'bullmq';
import { redisOptions } from './redis.js';

export const QUEUE = {
  inbound: 'wa-inbound',
  agentTurn: 'agent-turn',
  video: 'video',
  checkins: 'checkins',
  voicePost: 'voice-post',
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
