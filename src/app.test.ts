import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from './app.js';
import { env } from './env.js';

describe('WhatsApp webhook HTTP', () => {
  const app = createApp();

  it('answers the Meta verification challenge', async () => {
    env.WHATSAPP_WEBHOOK_VERIFY_TOKEN = 'verify-me';
    const ok = await request(app)
      .get('/whatsapp/webhook')
      .query({ 'hub.mode': 'subscribe', 'hub.verify_token': 'verify-me', 'hub.challenge': '123' });
    expect(ok.status).toBe(200);
    expect(ok.text).toBe('123');
    const bad = await request(app)
      .get('/whatsapp/webhook')
      .query({ 'hub.mode': 'subscribe', 'hub.verify_token': 'nope', 'hub.challenge': '123' });
    expect(bad.status).toBe(403);
  });

  it('rejects unsigned POSTs when an app secret is configured', async () => {
    env.META_APP_SECRET = 'secret';
    const res = await request(app)
      .post('/whatsapp/webhook')
      .set('x-hub-signature-256', 'sha256=deadbeef')
      .send({ object: 'whatsapp_business_account', entry: [] });
    expect(res.status).toBe(403);
  });
});
