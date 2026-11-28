import express, { type ErrorRequestHandler } from 'express';
import { pool } from './db/client.js';
import { errMsg, logger } from './logger.js';
import { filesRouter } from './storage/routes.js';
import { uploadsRouter } from './uploads/routes.js';
import { voiceRouter } from './voice/routes.js';
import { whatsappRouter, type RawBodyRequest } from './whatsapp/routes.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Local-dev storage PUT streams the raw body; must come before body parsers.
  app.use(filesRouter);

  // Keep the raw body for Meta's HMAC signature check (vetpal index.ts pattern).
  app.use(
    express.json({
      limit: '5mb',
      verify: (req, _res, buf) => {
        (req as RawBodyRequest).rawBody = Buffer.from(buf);
      },
    }),
  );

  app.get('/health', async (_req, res) => {
    try {
      await pool.query('select 1');
      res.json({ ok: true });
    } catch (error) {
      res.status(503).json({ ok: false, error: errMsg(error) });
    }
  });

  app.use('/whatsapp', whatsappRouter);
  app.use(uploadsRouter);
  app.use(voiceRouter);
  app.use(express.static('public', { index: false }));

  const onError: ErrorRequestHandler = (error, _req, res, _next) => {
    logger.error({ err: errMsg(error) }, '[http] unhandled error');
    res.status(500).json({ error: 'internal_error' });
  };
  app.use(onError);
  return app;
}
