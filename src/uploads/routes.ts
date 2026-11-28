import { mkdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/client.js';
import { waMessages } from '../db/schema/index.js';
import { createMediaAsset } from '../content/repository.js';
import { env } from '../env.js';
import { getFounder } from '../founders/repository.js';
import { errMsg, logger } from '../logger.js';
import { enqueueAgentTurn } from '../queues/index.js';
import { redis } from '../queues/redis.js';
import { extFromMime, mediaKey, storage } from '../storage/index.js';
import { probe, type ProbeResult } from '../video/ffmpeg.js';
import { hashToken } from '../lib/tokens.js';
import { readUploadGrant } from './service.js';

export const uploadsRouter = Router();

uploadsRouter.get('/upload/:token', async (req, res) => {
  const grant = await readUploadGrant(req.params.token);
  if (!grant)
    return res.status(410).send('This upload link has expired. Ask Content Buddy for a new one.');
  res.sendFile(path.resolve('public/upload.html'));
});

const targetSchema = z.object({
  mimeType: z.string().regex(/^video\//),
  filename: z.string().max(200),
});

uploadsRouter.post('/upload/:token/target', async (req, res) => {
  const grant = await readUploadGrant(req.params.token);
  if (!grant) return res.sendStatus(410);
  const parsed = targetSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Only video files can be uploaded.' });
  const key = mediaKey(grant.founderId, extFromMime(parsed.data.mimeType));
  // Remember which key belongs to this upload so /complete can't be pointed elsewhere.
  await redis().set(`upload-key:${hashToken(req.params.token)}:${key}`, '1', 'EX', 24 * 3600);
  const target = await storage().signedUpload(key);
  res.json({ key, ...target });
});

const completeSchema = z.object({
  key: z.string(),
  mimeType: z.string(),
  filename: z.string().max(200),
  sizeBytes: z.number().int().nonnegative(),
});

uploadsRouter.post('/upload/:token/complete', async (req, res) => {
  const grant = await readUploadGrant(req.params.token);
  if (!grant) return res.sendStatus(410);
  const parsed = completeSchema.safeParse(req.body);
  if (!parsed.success) return res.sendStatus(400);
  const { key, mimeType, filename, sizeBytes } = parsed.data;
  const known = await redis().get(`upload-key:${hashToken(req.params.token)}:${key}`);
  if (!known) return res.sendStatus(403);

  const founder = await getFounder(grant.founderId);
  if (!founder) return res.sendStatus(404);

  let probed: ProbeResult;
  const tmp = path.join(env.WORK_DIR, 'ingest', `${crypto.randomUUID()}.${extFromMime(mimeType)}`);
  try {
    await mkdir(path.dirname(tmp), { recursive: true });
    await storage().download(key, tmp);
    probed = await probe(tmp);
    if (!probed.hasVideo)
      return res.status(400).json({ error: 'That file does not look like a video.' });
  } catch (error) {
    logger.warn({ err: errMsg(error) }, '[upload] probe failed');
    return res.status(400).json({ error: 'Could not read that video.' });
  } finally {
    await rm(tmp, { force: true });
  }

  const asset = await createMediaAsset({
    founderId: founder.id,
    kind: 'raw_video',
    storagePath: key,
    mimeType,
    filename,
    sizeBytes,
    durationSec: probed.durationSec,
    width: probed.width,
    height: probed.height,
  });

  // Surface the upload to the agent as if it arrived over WhatsApp.
  await db.insert(waMessages).values({
    founderId: founder.id,
    waId: founder.waId,
    direction: 'inbound',
    type: 'video',
    status: 'received',
    textBody: grant.note ? `(uploaded via link: ${grant.note})` : '(uploaded via link)',
    mediaAssetId: asset.id,
  });
  await enqueueAgentTurn(founder.id, 1_000);
  res.json({ ok: true, assetId: asset.id });
});
