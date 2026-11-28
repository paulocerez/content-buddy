import { createHmac, timingSafeEqual } from 'node:crypto';

/** HMAC-SHA256 check of Meta's x-hub-signature-256 header (from vetpal service.ts). */
export function verifyWhatsAppSignature(
  rawBody: string | Buffer | undefined,
  signatureHeader: string | undefined,
  appSecret: string | undefined,
): boolean {
  if (!rawBody || !signatureHeader || !appSecret) return false;
  const expected = createHmac('sha256', appSecret).update(rawBody).digest('hex');
  const received = signatureHeader.replace(/^sha256=/, '');
  try {
    const a = Buffer.from(expected, 'hex');
    const b = Buffer.from(received, 'hex');
    return a.length === b.length && timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export function verifyWebhookChallenge(
  input: { mode?: string; token?: string; challenge?: string },
  verifyToken: string,
): string | null {
  if (input.mode === 'subscribe' && verifyToken && input.token === verifyToken) {
    return input.challenge ?? '';
  }
  return null;
}
