import { env } from '../env.js';
import { hashToken, newToken } from '../lib/tokens.js';
import { redis } from '../queues/redis.js';

/**
 * Upload links for footage too large for WhatsApp (~16 MB video cap). The
 * founder opens /upload/<token>, the browser PUTs the file straight to storage,
 * then the page calls /upload/<token>/complete.
 */
export interface UploadGrant {
  founderId: string;
  note?: string;
}

const TTL_SEC = 24 * 3600;
const key = (token: string) => `upload:${hashToken(token)}`;

export async function createUploadLink(founderId: string, note?: string): Promise<string> {
  const token = newToken();
  await redis().set(
    key(token),
    JSON.stringify({ founderId, note } satisfies UploadGrant),
    'EX',
    TTL_SEC,
  );
  return `${env.PUBLIC_BASE_URL}/upload/${token}`;
}

export async function readUploadGrant(token: string): Promise<UploadGrant | null> {
  const raw = await redis().get(key(token));
  return raw ? (JSON.parse(raw) as UploadGrant) : null;
}
