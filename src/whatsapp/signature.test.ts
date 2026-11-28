import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { verifyWebhookChallenge, verifyWhatsAppSignature } from './signature.js';

const secret = 'app-secret';
const body = JSON.stringify({ object: 'whatsapp_business_account', entry: [] });
const sign = (b: string, s = secret) => `sha256=${createHmac('sha256', s).update(b).digest('hex')}`;

describe('verifyWhatsAppSignature', () => {
  it('accepts a valid signature', () => {
    expect(verifyWhatsAppSignature(body, sign(body), secret)).toBe(true);
    expect(verifyWhatsAppSignature(Buffer.from(body), sign(body), secret)).toBe(true);
  });
  it('rejects tampered bodies, wrong secrets and missing input', () => {
    expect(verifyWhatsAppSignature(body + ' ', sign(body), secret)).toBe(false);
    expect(verifyWhatsAppSignature(body, sign(body, 'other'), secret)).toBe(false);
    expect(verifyWhatsAppSignature(body, undefined, secret)).toBe(false);
    expect(verifyWhatsAppSignature(body, sign(body), undefined)).toBe(false);
    expect(verifyWhatsAppSignature(body, 'sha256=nothex', secret)).toBe(false);
  });
});

describe('verifyWebhookChallenge', () => {
  it('echoes the challenge only for the right token', () => {
    expect(verifyWebhookChallenge({ mode: 'subscribe', token: 't', challenge: '42' }, 't')).toBe(
      '42',
    );
    expect(
      verifyWebhookChallenge({ mode: 'subscribe', token: 'x', challenge: '42' }, 't'),
    ).toBeNull();
    expect(
      verifyWebhookChallenge({ mode: 'subscribe', token: '', challenge: '42' }, ''),
    ).toBeNull();
  });
});
