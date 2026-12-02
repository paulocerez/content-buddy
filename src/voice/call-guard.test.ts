import { describe, expect, it } from 'vitest';
import { callBlock, hasCallPermission, isCallHour, type GuardFounder } from './call-guard.js';

// 2026-12-02 10:00 in Berlin (CET, UTC+1)
const at = new Date('2026-12-02T09:00:00Z');
const founder: GuardFounder = {
  status: 'active',
  timezone: 'Europe/Berlin',
  callPermissionUntil: new Date('2026-12-05T00:00:00Z'),
  callPermissionPermanent: false,
  missedCallStreak: 0,
};
const ok = { enabled: true, callsLast24h: 0 };

describe('hasCallPermission', () => {
  it('honours expiry and permanent grants', () => {
    expect(hasCallPermission(founder, at)).toBe(true);
    expect(hasCallPermission(founder, new Date('2026-12-06T00:00:00Z'))).toBe(false);
    expect(hasCallPermission({ ...founder, callPermissionUntil: null }, at)).toBe(false);
    expect(
      hasCallPermission(
        { ...founder, callPermissionUntil: null, callPermissionPermanent: true },
        at,
      ),
    ).toBe(true);
  });
});

describe('isCallHour', () => {
  it('uses the founder timezone', () => {
    expect(isCallHour('Europe/Berlin', at)).toBe(true);
    expect(isCallHour('Europe/Berlin', new Date('2026-12-02T07:30:00Z'))).toBe(false); // 08:30
    expect(isCallHour('Europe/Berlin', new Date('2026-12-02T19:00:00Z'))).toBe(false); // 20:00
    expect(isCallHour('America/New_York', at)).toBe(false); // 04:00
    expect(isCallHour('Not/AZone', at)).toBe(false);
  });
});

describe('callBlock', () => {
  it('lets a call the founder asked for through, at any hour, without permission', () => {
    const asked = { ...ok, requested: true };
    const late = new Date('2026-12-02T23:41:00Z'); // 00:41 Berlin
    const noPermission = { ...founder, callPermissionUntil: null, missedCallStreak: 5 };
    expect(callBlock(noPermission, late, { ...asked, callsLast24h: 9 })).toBeNull();
    expect(callBlock(noPermission, late, { ...asked, enabled: false })).toBe('calling_disabled');
    expect(callBlock({ ...founder, status: 'paused' }, late, asked)).toBe('founder_inactive');
  });

  it('allows a call when everything lines up', () => {
    expect(callBlock(founder, at, ok)).toBeNull();
  });
  it('reports the first rule that blocks', () => {
    expect(callBlock(founder, at, { ...ok, enabled: false })).toBe('calling_disabled');
    expect(callBlock({ ...founder, status: 'paused' }, at, ok)).toBe('founder_inactive');
    expect(callBlock({ ...founder, callPermissionUntil: null }, at, ok)).toBe('no_permission');
    expect(callBlock({ ...founder, missedCallStreak: 2 }, at, ok)).toBe('too_many_missed');
    expect(callBlock(founder, new Date('2026-12-02T21:00:00Z'), ok)).toBe('quiet_hours');
    expect(callBlock(founder, at, { ...ok, callsLast24h: 2 })).toBe('daily_cap');
  });
});
