/**
 * Background worker process: WhatsApp inbound processing, agent turns, video
 * rendering, check-ins, Buddy-initiated WhatsApp calls, post-call summaries and style playbook distillation (BullMQ on Redis).
 */
import { Worker, type Job } from 'bullmq';
import { runAgentTurn } from './agent/run-turn.js';
import { scheduleDueCheckins, sendCheckin } from './checkins/service.js';
import { pool } from './db/client.js';
import { errMsg, logger } from './logger.js';
import { closeQueues, queue, QUEUE, type QueueName } from './queues/index.js';
import { redisOptions } from './queues/redis.js';
import { runStyleDistill } from './style/service.js';
import { processVideoJob } from './video/pipeline.js';
import { checkMissedCall, dialScheduledCall } from './voice/calls.js';
import { summarizeVoiceSession } from './voice/summarize.js';
import { handleWebhookEvent, markWebhookEventProcessed } from './whatsapp/inbound.js';
import type { WebhookEvent } from './whatsapp/webhook-parse.js';

function start(name: QueueName, processor: (job: Job) => Promise<unknown>, concurrency: number) {
  const worker = new Worker(name, processor, { connection: redisOptions(true), concurrency });
  worker.on('failed', (job, error) =>
    logger.error({ queue: name, jobId: job?.id, err: errMsg(error) }, '[worker] job failed'),
  );
  worker.on('error', (error) =>
    logger.error({ queue: name, err: errMsg(error) }, '[worker] error'),
  );
  return worker;
}

const workers = [
  start(
    QUEUE.inbound,
    async (job) => {
      const event = job.data as WebhookEvent;
      try {
        await handleWebhookEvent(event);
        await markWebhookEventProcessed(event.key);
      } catch (error) {
        await markWebhookEventProcessed(event.key, errMsg(error));
        throw error;
      }
    },
    8,
  ),
  start(QUEUE.agentTurn, (job) => runAgentTurn((job.data as { founderId: string }).founderId), 4),
  // Rendering is CPU-heavy; scale with more worker instances rather than concurrency.
  start(QUEUE.video, (job) => processVideoJob((job.data as { jobId: string }).jobId), 1),
  start(
    QUEUE.checkins,
    async (job) => {
      if (job.name === 'tick') return { queued: await scheduleDueCheckins() };
      return sendCheckin((job.data as { checkinId: string }).checkinId);
    },
    4,
  ),
  start(
    QUEUE.voicePost,
    (job) => summarizeVoiceSession((job.data as { voiceSessionId: string }).voiceSessionId),
    2,
  ),
  start(
    QUEUE.voiceDial,
    (job) => {
      const { scheduledCallId } = job.data as { scheduledCallId: string };
      return job.name === 'missed-check'
        ? checkMissedCall(scheduledCallId)
        : dialScheduledCall(scheduledCallId);
    },
    4,
  ),
  start(QUEUE.style, (job) => runStyleDistill((job.data as { founderId: string }).founderId), 2),
];

await queue(QUEUE.checkins).upsertJobScheduler(
  'checkin-tick',
  { pattern: '*/15 * * * *' },
  { name: 'tick', data: {}, opts: { removeOnComplete: 100, removeOnFail: 100 } },
);

logger.info('Content Buddy worker started');

async function shutdown(signal: string) {
  logger.info(`${signal} received, draining workers`);
  await Promise.all(workers.map((w) => w.close()));
  await closeQueues();
  await pool.end();
  process.exit(0);
}
process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
