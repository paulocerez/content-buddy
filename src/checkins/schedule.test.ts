import { describe, expect, it } from 'vitest';
import { dueCheckin, localParts } from './schedule.js';

const founder = {
  status: 'active' as const,
  timezone: 'Europe/Berlin',
  checkinCadence: 'weekdays' as const,
  checkinHour: 9,
  weeklyCheckinDay: 1,
  lastInboundAt: null,
};

describe('localParts', () => {
  it('converts to the founder timezone', () => {
    // 2026-11-27 is a Friday; 08:30Z = 09:30 in Berlin (CET)
    expect(localParts(new Date('2026-11-27T08:30:00Z'), 'Europe/Berlin')).toEqual({
      date: '2026-11-27',
      hour: 9,
      isoWeekday: 5,
    });
    expect(localParts(new Date('2026-11-27T08:30:00Z'), 'America/Los_Angeles').date).toBe(
      '2026-11-27',
    );
  });
});

describe('dueCheckin', () => {
  it('is due on a weekday at the configured local hour', () => {
    expect(dueCheckin(founder, new Date('2026-11-27T08:15:00Z'))).toEqual({
      kind: 'daily',
      localDate: '2026-11-27',
    });
  });
  it('is not due at other hours, on weekends for weekdays cadence, or when inactive', () => {
    expect(dueCheckin(founder, new Date('2026-11-27T10:15:00Z'))).toBeNull();
    expect(dueCheckin(founder, new Date('2026-11-28T08:15:00Z'))).toBeNull(); // Saturday
    expect(
      dueCheckin({ ...founder, status: 'paused' }, new Date('2026-11-27T08:15:00Z')),
    ).toBeNull();
    expect(
      dueCheckin({ ...founder, checkinCadence: 'off' }, new Date('2026-11-27T08:15:00Z')),
    ).toBeNull();
  });
  it('sends the weekly planning check-in on its day instead of the daily one', () => {
    expect(dueCheckin(founder, new Date('2026-11-30T08:15:00Z'))).toEqual({
      kind: 'weekly',
      localDate: '2026-11-30',
    });
    expect(
      dueCheckin({ ...founder, checkinCadence: 'weekly' }, new Date('2026-11-27T08:15:00Z')),
    ).toBeNull();
  });
  it('skips the daily nudge when the founder is already chatting', () => {
    const now = new Date('2026-11-27T08:15:00Z');
    expect(
      dueCheckin({ ...founder, lastInboundAt: new Date(now.getTime() - 3600_000) }, now),
    ).toBeNull();
  });
  it('respects timezones far from UTC', () => {
    const la = { ...founder, timezone: 'America/Los_Angeles' };
    expect(dueCheckin(la, new Date('2026-11-27T17:05:00Z'))).toEqual({
      kind: 'daily',
      localDate: '2026-11-27',
    });
  });
});
