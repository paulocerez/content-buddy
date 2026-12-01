import { localParts } from '../checkins/schedule.js';

/** Minimal idea shape the plan helpers need (a subset of the content_ideas row). */
export interface PlannedIdea {
  id: string;
  title: string;
  status: string;
  platform: string | null;
  format: string | null;
  plannedDate: string | null;
  plannedTime: string | null;
}

export interface DateRange {
  from: string; // YYYY-MM-DD, inclusive
  to: string; // YYYY-MM-DD, inclusive
}

const DAY_MS = 24 * 3600_000;
const toUtc = (d: string) => new Date(`${d}T00:00:00Z`);
const fromUtc = (d: Date) => d.toISOString().slice(0, 10);

/** Shift a local YYYY-MM-DD date by whole days. */
export function addDays(localDate: string, days: number): string {
  return fromUtc(new Date(toUtc(localDate).getTime() + days * DAY_MS));
}

/** The founder's local date today. Falls back to UTC for an invalid timezone. */
export function localToday(now: Date, timeZone: string): string {
  try {
    return localParts(now, timeZone).date;
  } catch {
    return fromUtc(now);
  }
}

/** `days` local days starting today in the founder's timezone. */
export function planWindow(now: Date, timeZone: string, days = 7): DateRange {
  const from = localToday(now, timeZone);
  return { from, to: addDays(from, days - 1) };
}

/** Monday–Sunday week containing the given local date. */
export function weekOf(localDate: string): DateRange {
  const isoWeekday = toUtc(localDate).getUTCDay() || 7; // 1=Mon..7=Sun
  const from = addDays(localDate, 1 - isoWeekday);
  return { from, to: addDays(from, 6) };
}

/** e.g. "Tue 03 Dec" */
export function dayLabel(localDate: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'UTC',
    weekday: 'short',
    day: '2-digit',
    month: 'short',
  }).format(toUtc(localDate));
}

const OPEN = (status: string) => status !== 'posted' && status !== 'dropped';

/** Past-dated ideas that were never posted. */
export function overdueIdeas<T extends PlannedIdea>(ideas: T[], today: string): T[] {
  return ideas.filter((i) => i.plannedDate !== null && i.plannedDate < today && OPEN(i.status));
}

function line(i: PlannedIdea): string {
  const where = [i.platform, i.format].filter(Boolean).join(', ');
  return `${i.plannedTime ? `${i.plannedTime} ` : ''}${i.id} | ${i.status} | ${where ? `${where} | ` : ''}${i.title}`;
}

function byDateTime(a: PlannedIdea, b: PlannedIdea): number {
  return (
    (a.plannedDate ?? '').localeCompare(b.plannedDate ?? '') ||
    (a.plannedTime ?? '99:99').localeCompare(b.plannedTime ?? '99:99')
  );
}

/**
 * Compact day-by-day plan for the agent and check-in prompts. Ideas dated
 * before `from` (default: today) show up only if they're still open, under "Overdue".
 */
export function formatPlan(ideas: PlannedIdea[], today: string, from = today): string {
  const dated = ideas.filter((i) => i.plannedDate !== null && i.status !== 'dropped');
  const overdue = overdueIdeas(dated, from).sort(byDateTime);
  const upcoming = dated.filter((i) => i.plannedDate! >= from).sort(byDateTime);

  const out: string[] = [];
  if (overdue.length) {
    out.push('Overdue:');
    for (const i of overdue) out.push(`- ${dayLabel(i.plannedDate!)} ${line(i)}`);
  }
  let current = '';
  for (const i of upcoming) {
    if (i.plannedDate !== current) {
      current = i.plannedDate!;
      out.push(`${dayLabel(current)}${current === today ? ' (today)' : ''}:`);
    }
    out.push(`- ${line(i)}`);
  }
  return out.length ? out.join('\n') : '(nothing planned)';
}
