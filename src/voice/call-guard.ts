/**
 * Pure rules for when Buddy may ring a founder. Enforced in code (not
 * just the prompt) both when a call is scheduled and again right before dialing.
 */
import { localParts } from '../checkins/schedule.js';
import type { Founder } from '../founders/repository.js';

/** Local hours [start, end) in which Buddy may call. */
export const CALL_HOURS = { start: 9, end: 20 } as const;
/** Calls Buddy may place in any rolling 24h. */
export const MAX_CALLS_PER_DAY = 2;
/** Stop ringing after this many unanswered calls in a row (Meta revokes permission soon after). */
export const MAX_MISSED_STREAK = 2;
/** How far ahead a call can be booked. */
export const MAX_SCHEDULE_AHEAD_MS = 7 * 24 * 3600_000;

export type CallBlock =
  | 'calling_disabled'
  | 'founder_inactive'
  | 'no_permission'
  | 'quiet_hours'
  | 'daily_cap'
  | 'too_many_missed';

export type GuardFounder = Pick<
  Founder,
  'status' | 'timezone' | 'callPermissionUntil' | 'callPermissionPermanent' | 'missedCallStreak'
>;

/** Our cached view of Meta's call permission (Meta's API is checked again before dialing). */
export function hasCallPermission(f: GuardFounder, at: Date): boolean {
  return f.callPermissionPermanent || (!!f.callPermissionUntil && f.callPermissionUntil > at);
}

export function isCallHour(timeZone: string, at: Date): boolean {
  try {
    const { hour } = localParts(at, timeZone);
    return hour >= CALL_HOURS.start && hour < CALL_HOURS.end;
  } catch {
    return false;
  }
}

export function callBlock(
  f: GuardFounder,
  at: Date,
  opts: {
    enabled: boolean;
    callsLast24h: number;
    /** The founder explicitly asked for this call: that is consent, and their timing wins. */
    requested?: boolean;
  },
): CallBlock | null {
  if (!opts.enabled) return 'calling_disabled';
  if (f.status === 'paused' || f.status === 'invited') return 'founder_inactive';
  if (opts.requested) return null;
  if (!hasCallPermission(f, at)) return 'no_permission';
  if (f.missedCallStreak >= MAX_MISSED_STREAK) return 'too_many_missed';
  if (!isCallHour(f.timezone, at)) return 'quiet_hours';
  if (opts.callsLast24h >= MAX_CALLS_PER_DAY) return 'daily_cap';
  return null;
}

export const CALL_BLOCK_HINT: Record<CallBlock, string> = {
  calling_disabled: 'Calling is not enabled. Use start_ideation_call to send a link instead.',
  founder_inactive: 'The founder is not active.',
  no_permission:
    'No call permission from the founder. Ask with request_call_permission (once, inside an active chat), or send a link with start_ideation_call.',
  quiet_hours: `Only call between ${CALL_HOURS.start}:00 and ${CALL_HOURS.end}:00 in the founder's local time. Pick another time.`,
  daily_cap: `At most ${MAX_CALLS_PER_DAY} calls per 24h. Schedule it for later or send a link with start_ideation_call.`,
  too_many_missed:
    'The last calls went unanswered, so ringing is paused. Send a link with start_ideation_call; ringing resumes after the founder joins a call or re-grants permission.',
};
