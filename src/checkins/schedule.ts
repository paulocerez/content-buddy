import type { Founder } from '../founders/repository.js';

export interface LocalParts {
  date: string; // YYYY-MM-DD
  hour: number;
  isoWeekday: number; // 1=Mon..7=Sun
}

export function localParts(now: Date, timeZone: string): LocalParts {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      hourCycle: 'h23',
      weekday: 'short',
    })
      .formatToParts(now)
      .map((p) => [p.type, p.value]),
  );
  const weekdays: Record<string, number> = {
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
    Sun: 7,
  };
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    hour: Number(parts.hour),
    isoWeekday: weekdays[parts.weekday as string] ?? 1,
  };
}

export type CheckinKind = 'daily' | 'weekly';

/**
 * Which check-in (if any) is due for this founder in the current local hour.
 * The weekly planning check-in replaces the daily one on its day.
 */
export function dueCheckin(
  founder: Pick<
    Founder,
    'status' | 'timezone' | 'checkinCadence' | 'checkinHour' | 'weeklyCheckinDay' | 'lastInboundAt'
  >,
  now: Date,
): { kind: CheckinKind; localDate: string } | null {
  if (founder.status !== 'active' || founder.checkinCadence === 'off') return null;
  let local: LocalParts;
  try {
    local = localParts(now, founder.timezone);
  } catch {
    return null;
  }
  if (local.hour !== founder.checkinHour) return null;

  if (local.isoWeekday === founder.weeklyCheckinDay)
    return { kind: 'weekly', localDate: local.date };
  if (founder.checkinCadence === 'weekly') return null;
  if (founder.checkinCadence === 'weekdays' && local.isoWeekday > 5) return null;

  // Founder is already chatting — a daily nudge would just be noise.
  if (founder.lastInboundAt && now.getTime() - founder.lastInboundAt.getTime() < 3 * 3600_000)
    return null;
  return { kind: 'daily', localDate: local.date };
}
