import { Router, type Request } from 'express';
import { env } from '../env.js';
import { errMsg, logger } from '../logger.js';
import { enqueue, QUEUE } from '../queues/index.js';
import { recordWebhookEvent } from './inbound.js';
import { verifyWebhookChallenge, verifyWhatsAppSignature } from './signature.js';
import { parseWebhook } from './webhook-parse.js';

export type RawBodyRequest = Request & { rawBody?: Buffer };

export const whatsappRouter = Router();

whatsappRouter.get('/webhook', (req, res) => {
  const challenge = verifyWebhookChallenge(
    {
      mode: req.query['hub.mode'] as string | undefined,
      token: req.query['hub.verify_token'] as string | undefined,
      challenge: req.query['hub.challenge'] as string | undefined,
    },
    env.WHATSAPP_WEBHOOK_VERIFY_TOKEN,
  );
  if (challenge === null) return res.sendStatus(403);
  return res.status(200).type('text/plain').send(challenge);
});

whatsappRouter.post('/webhook', async (req: RawBodyRequest, res) => {
  if (env.META_APP_SECRET || env.NODE_ENV === 'production') {
    const ok = verifyWhatsAppSignature(
      req.rawBody,
      req.header('x-hub-signature-256'),
      env.META_APP_SECRET,
    );
    if (!ok) return res.sendStatus(403);
  } else {
    logger.warn('[webhook] META_APP_SECRET not set — skipping signature check (dev only)');
  }

  try {
    // Dedupe + enqueue, then ack fast. Processing happens in the worker.
    for (const event of parseWebhook(req.body)) {
      const fresh = await recordWebhookEvent(event.key, event);
      if (!fresh) continue;
      await enqueue(QUEUE.inbound, event.kind, event, {
        jobId: event.key.replace(/:/g, '_'),
        attempts: 3,
        backoff: { type: 'exponential', delay: 5_000 },
      });
    }
    return res.sendStatus(200);
  } catch (error) {
    logger.error({ err: errMsg(error) }, '[webhook] failed to enqueue');
    // 500 makes Meta retry; dedupe keeps that safe.
    return res.sendStatus(500);
  }
});
