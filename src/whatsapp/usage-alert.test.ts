import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  count: 0,
  redisKeys: new Map<string, string>(),
  env: { FREE_TIER_ALERT_THRESHOLD: 950 },
}));

vi.mock('../env.js', () => ({ env: state.env }));
vi.mock('../logger.js', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
  errMsg: (e: unknown) => String(e),
}));
vi.mock('../db/client.js', () => ({
  db: {
    select: () => ({ from: () => ({ where: async () => [{ n: state.count }] }) }),
  },
}));
vi.mock('../queues/redis.js', () => ({
  redis: () => ({
    set: async (key: string, value: string) => {
      if (state.redisKeys.has(key)) return null;
      state.redisKeys.set(key, value);
      return 'OK';
    },
    del: async (key: string) => state.redisKeys.delete(key),
  }),
}));
const sendText = vi.fn(async (_founder: unknown, _text: string) => [] as (string | null)[]);
vi.mock('./outbound.js', () => ({ sendText }));

const { checkFreeTierUsage, monthKey, monthStart } = await import('./usage-alert.js');

const founderA = { id: 'a', waId: '4917000000001', lastInboundAt: new Date() };
const founderB = { id: 'b', waId: '4917000000002', lastInboundAt: new Date() };

describe('month helpers', () => {
  it('uses the UTC calendar month', () => {
    const d = new Date('2026-11-29T23:30:00Z');
    expect(monthKey(d)).toBe('2026-11');
    expect(monthStart(d).toISOString()).toBe('2026-11-01T00:00:00.000Z');
  });
});

describe('checkFreeTierUsage', () => {
  const now = new Date('2026-11-29T12:00:00Z');
  beforeEach(() => {
    state.count = 0;
    state.redisKeys.clear();
    state.env.FREE_TIER_ALERT_THRESHOLD = 950;
    sendText.mockClear();
  });

  it('does nothing below the threshold', async () => {
    state.count = 949;
    await checkFreeTierUsage(founderA, now);
    expect(sendText).not.toHaveBeenCalled();
  });

  it('alerts the founder who triggered it, once per month', async () => {
    state.count = 950;
    await checkFreeTierUsage(founderA, now);
    state.count = 951;
    await checkFreeTierUsage(founderB, now);
    expect(sendText).toHaveBeenCalledTimes(1);
    expect(sendText.mock.calls[0]![0]).toBe(founderA);
    expect(sendText.mock.calls[0]![1]).toContain('950');
  });

  it('alerts again in the next month', async () => {
    state.count = 950;
    await checkFreeTierUsage(founderA, now);
    await checkFreeTierUsage(founderB, new Date('2026-12-02T08:00:00Z'));
    expect(sendText).toHaveBeenCalledTimes(2);
    expect(sendText.mock.calls[1]![0]).toBe(founderB);
  });

  it('re-arms if sending fails', async () => {
    state.count = 960;
    sendText.mockRejectedValueOnce(new Error('boom'));
    await checkFreeTierUsage(founderA, now);
    expect(state.redisKeys.size).toBe(0);
    await checkFreeTierUsage(founderB, now);
    expect(sendText).toHaveBeenCalledTimes(2);
  });

  it('is off when the threshold is 0', async () => {
    state.env.FREE_TIER_ALERT_THRESHOLD = 0;
    state.count = 999;
    await checkFreeTierUsage(founderA, now);
    expect(sendText).not.toHaveBeenCalled();
  });
});
