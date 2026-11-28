import { createHmac } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { Upload } from '@aws-sdk/lib-storage';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { env } from '../env.js';

/**
 * Object storage for raw footage, renders and other media. Uses a private
 * S3-compatible bucket (Cloudflare R2) in production and falls back to the
 * local filesystem when S3 isn't configured (dev/tests).
 */
export interface StorageDriver {
  put(key: string, data: Buffer, contentType: string): Promise<void>;
  putFile(key: string, filePath: string, contentType: string): Promise<void>;
  get(key: string): Promise<Buffer>;
  /** Download straight to a local file (avoids holding big videos in memory twice). */
  download(key: string, destPath: string): Promise<void>;
  signedUrl(key: string, expiresInSec: number): Promise<string>;
  /** A URL + method the browser can upload the file to directly. */
  signedUpload(
    key: string,
  ): Promise<{ method: 'PUT'; url: string; headers: Record<string, string> }>;
}

/**
 * S3-compatible driver. Targets Cloudflare R2 (S3_ENDPOINT=https://<account>.r2.cloudflarestorage.com,
 * S3_REGION=auto) but works with AWS S3 or MinIO as well.
 */
export class S3Driver implements StorageDriver {
  private client: S3Client;
  constructor(
    private bucket: string,
    opts: { endpoint?: string; region: string; accessKeyId: string; secretAccessKey: string },
  ) {
    this.client = new S3Client({
      region: opts.region,
      endpoint: opts.endpoint,
      credentials: { accessKeyId: opts.accessKeyId, secretAccessKey: opts.secretAccessKey },
      // Path-style (endpoint/bucket/key) works on R2 and MinIO and avoids bucket subdomain DNS.
      forcePathStyle: !!opts.endpoint,
      // R2 and MinIO don't support the newer default checksum headers on presigned uploads.
      requestChecksumCalculation: 'WHEN_REQUIRED',
      responseChecksumValidation: 'WHEN_REQUIRED',
    });
  }
  async put(key: string, data: Buffer, contentType: string) {
    await this.client.send(
      new PutObjectCommand({ Bucket: this.bucket, Key: key, Body: data, ContentType: contentType }),
    );
  }
  async putFile(key: string, filePath: string, contentType: string) {
    // Multipart upload streams large renders without buffering them in memory.
    await new Upload({
      client: this.client,
      params: {
        Bucket: this.bucket,
        Key: key,
        Body: createReadStream(filePath),
        ContentType: contentType,
      },
    }).done();
  }
  private async body(key: string): Promise<Readable> {
    const res = await this.client.send(new GetObjectCommand({ Bucket: this.bucket, Key: key }));
    if (!res.Body) throw new Error(`storage object ${key} has no body`);
    return res.Body as Readable;
  }
  async get(key: string) {
    const chunks: Buffer[] = [];
    for await (const chunk of await this.body(key)) chunks.push(Buffer.from(chunk as Uint8Array));
    return Buffer.concat(chunks);
  }
  async download(key: string, destPath: string) {
    await mkdir(path.dirname(destPath), { recursive: true });
    await pipeline(await this.body(key), createWriteStream(destPath));
  }
  async signedUrl(key: string, expiresInSec: number) {
    return getSignedUrl(this.client, new GetObjectCommand({ Bucket: this.bucket, Key: key }), {
      // SigV4 presigned URLs are capped at 7 days.
      expiresIn: Math.min(expiresInSec, 7 * 24 * 3600),
    });
  }
  async signedUpload(key: string) {
    const url = await getSignedUrl(
      this.client,
      new PutObjectCommand({ Bucket: this.bucket, Key: key }),
      { expiresIn: 3600 },
    );
    return { method: 'PUT' as const, url, headers: {} };
  }
}

/** Dev driver: files under WORK_DIR/storage, served by the web app at /files. */
export class LocalDriver implements StorageDriver {
  constructor(
    private root: string,
    private baseUrl: string,
    private secret: string,
  ) {}
  resolve(key: string) {
    const p = path.resolve(this.root, key);
    if (!p.startsWith(path.resolve(this.root))) throw new Error('invalid storage key');
    return p;
  }
  sign(key: string, exp: number, op: 'get' | 'put') {
    return createHmac('sha256', this.secret).update(`${op}:${key}:${exp}`).digest('hex');
  }
  verify(key: string, exp: number, sig: string, op: 'get' | 'put') {
    return exp > Date.now() / 1000 && this.sign(key, exp, op) === sig;
  }
  async put(key: string, data: Buffer) {
    const p = this.resolve(key);
    await mkdir(path.dirname(p), { recursive: true });
    await writeFile(p, data);
  }
  async putFile(key: string, filePath: string) {
    const p = this.resolve(key);
    await mkdir(path.dirname(p), { recursive: true });
    await pipeline(createReadStream(filePath), createWriteStream(p));
  }
  get(key: string) {
    return readFile(this.resolve(key));
  }
  async download(key: string, destPath: string) {
    await mkdir(path.dirname(destPath), { recursive: true });
    await pipeline(createReadStream(this.resolve(key)), createWriteStream(destPath));
  }
  async exists(key: string) {
    return stat(this.resolve(key)).then(
      () => true,
      () => false,
    );
  }
  async signedUrl(key: string, expiresInSec: number) {
    const exp = Math.floor(Date.now() / 1000) + expiresInSec;
    const q = new URLSearchParams({ key, exp: String(exp), sig: this.sign(key, exp, 'get') });
    return `${this.baseUrl}/files?${q}`;
  }
  async signedUpload(key: string) {
    const exp = Math.floor(Date.now() / 1000) + 3600;
    const q = new URLSearchParams({ key, exp: String(exp), sig: this.sign(key, exp, 'put') });
    return { method: 'PUT' as const, url: `${this.baseUrl}/files?${q}`, headers: {} };
  }
}

let driver: StorageDriver | null = null;
export function storage(): StorageDriver {
  if (!driver) {
    driver =
      env.S3_BUCKET && env.S3_ACCESS_KEY_ID && env.S3_SECRET_ACCESS_KEY
        ? new S3Driver(env.S3_BUCKET, {
            endpoint: env.S3_ENDPOINT,
            region: env.S3_REGION,
            accessKeyId: env.S3_ACCESS_KEY_ID,
            secretAccessKey: env.S3_SECRET_ACCESS_KEY,
          })
        : new LocalDriver(
            path.join(env.WORK_DIR, 'storage'),
            env.PUBLIC_BASE_URL,
            env.WHATSAPP_WEBHOOK_VERIFY_TOKEN || 'dev-secret',
          );
  }
  return driver;
}

export function setStorageDriver(d: StorageDriver) {
  driver = d;
}

export function mediaKey(founderId: string, ext: string, folder = 'raw'): string {
  const stamp = new Date().toISOString().slice(0, 10);
  return `${founderId}/${folder}/${stamp}/${crypto.randomUUID()}.${ext.replace(/^\./, '')}`;
}

export function extFromMime(mime: string): string {
  const map: Record<string, string> = {
    'video/mp4': 'mp4',
    'video/quicktime': 'mov',
    'video/3gpp': '3gp',
    'video/webm': 'webm',
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'audio/ogg': 'ogg',
    'audio/mpeg': 'mp3',
    'audio/mp4': 'm4a',
    'audio/aac': 'aac',
    'application/pdf': 'pdf',
  };
  return map[mime] ?? mime.split('/')[1]?.split(';')[0] ?? 'bin';
}
