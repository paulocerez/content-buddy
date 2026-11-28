import { describe, expect, it } from 'vitest';
import { computeWhatsAppWindow, WHATSAPP_WINDOW_MS } from './window.js';

describe('computeWhatsAppWindow', () => {
  const now = Date.parse('2026-11-28T12:00:00Z');
  it('is closed with no inbound message', () => {
    expect(computeWhatsAppWindow(null, now).isOpen).toBe(false);
  });
  it('is open within 24h and reports remaining time', () => {
    const w = computeWhatsAppWindow(new Date(now - 3600_000), now);
    expect(w.isOpen).toBe(true);
    expect(w.secondsRemaining).toBe(23 * 3600);
  });
  it('closes exactly at 24h', () => {
    expect(computeWhatsAppWindow(new Date(now - WHATSAPP_WINDOW_MS), now).isOpen).toBe(false);
  });
});
