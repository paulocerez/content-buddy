import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import { Router } from 'express';
import { LocalDriver, storage } from './index.js';

/** Serves signed GET/PUT for the local dev storage driver. No-op with S3/R2. */
export const filesRouter = Router();

function params(q: Record<string, unknown>) {
  return { key: String(q.key ?? ''), exp: Number(q.exp ?? 0), sig: String(q.sig ?? '') };
}

filesRouter.get('/files', (req, res) => {
  const d = storage();
  if (!(d instanceof LocalDriver)) return res.sendStatus(404);
  const { key, exp, sig } = params(req.query);
  if (!d.verify(key, exp, sig, 'get')) return res.sendStatus(403);
  const stream = createReadStream(d.resolve(key));
  stream.on('error', () => res.sendStatus(404));
  res.attachment(path.basename(key));
  stream.pipe(res);
});

filesRouter.put('/files', async (req, res) => {
  const d = storage();
  if (!(d instanceof LocalDriver)) return res.sendStatus(404);
  const { key, exp, sig } = params(req.query);
  if (!d.verify(key, exp, sig, 'put')) return res.sendStatus(403);
  const dest = d.resolve(key);
  await mkdir(path.dirname(dest), { recursive: true });
  await pipeline(req, createWriteStream(dest));
  res.sendStatus(200);
});
