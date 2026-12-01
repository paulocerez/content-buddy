import { addDays, overdueIdeas, type DateRange, type PlannedIdea } from './plan.js';

/** One row of the plan table. `day` is set on the first row of each day group. */
export interface PlanRow {
  date: string;
  day: string | null;
  today: boolean;
  /** A day before today. */
  past: boolean;
  /** Open (not posted) post whose date has passed. */
  overdue: boolean;
  /** null = an empty day ("nothing planned"). */
  idea: { title: string; time: string | null; status: string } | null;
}

const byTime = (a: PlannedIdea, b: PlannedIdea) =>
  (a.plannedTime ?? '99:99').localeCompare(b.plannedTime ?? '99:99');

const toRow = (i: PlannedIdea) => ({ title: i.title, time: i.plannedTime, status: i.status });

/** e.g. "Tue 01" — short enough for a narrow phone-width column. */
export function shortDay(localDate: string): string {
  const d = new Date(`${localDate}T00:00:00Z`);
  const wd = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getUTCDay()]!;
  return `${wd} ${localDate.slice(8, 10)}`;
}

/**
 * Rows for every day in the range, in date order (empty days included), with
 * slipped posts from before the range first. Posts within a day are ordered by time.
 */
export function buildPlanRows(ideas: PlannedIdea[], range: DateRange, today: string): PlanRow[] {
  const live = ideas.filter((i) => i.plannedDate !== null && i.status !== 'dropped');
  const rows: PlanRow[] = [];

  const cutoff = range.from < today ? range.from : today;
  const slipped = overdueIdeas(live, cutoff).sort(
    (a, b) => a.plannedDate!.localeCompare(b.plannedDate!) || byTime(a, b),
  );
  let prev: string | null = null;
  for (const i of slipped) {
    rows.push({
      date: i.plannedDate!,
      day: i.plannedDate === prev ? null : shortDay(i.plannedDate!),
      today: false,
      past: true,
      overdue: true,
      idea: toRow(i),
    });
    prev = i.plannedDate;
  }

  for (let d = range.from; d <= range.to; d = addDays(d, 1)) {
    const onDay = live.filter((i) => i.plannedDate === d).sort(byTime);
    const base = { date: d, today: d === today, past: d < today };
    if (onDay.length === 0) {
      rows.push({ ...base, day: shortDay(d), overdue: false, idea: null });
      continue;
    }
    onDay.forEach((i, n) =>
      rows.push({
        ...base,
        day: n === 0 ? shortDay(d) : null,
        overdue: d < today && i.status !== 'posted',
        idea: toRow(i),
      }),
    );
  }
  return rows;
}

/** Word-wrap to at most `maxLines` lines of `width` chars, ellipsizing the rest. */
export function wrapText(text: string, width: number, maxLines: number): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (next.length <= width) {
      cur = next;
      continue;
    }
    if (cur) lines.push(cur);
    cur = w.length > width ? `${w.slice(0, width - 3)}...` : w;
  }
  if (cur) lines.push(cur);
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  const last = kept[maxLines - 1]!;
  kept[maxLines - 1] = `${last.length > width - 3 ? last.slice(0, width - 3).trimEnd() : last}...`;
  return kept;
}

/** Status words cut to fit the 6-char column. */
const STATUS_LABEL: Record<string, string> = {
  idea: 'idea',
  scripted: 'script',
  recorded: 'filmed',
  editing: 'edit',
  ready: 'ready',
  posted: 'posted',
};

const DAY_W = 6;
const STATUS_W = 6;
/** Narrowest table that still leaves a usable post column. */
export const MIN_TABLE_WIDTH = 34;
/** Fits a phone screen in WhatsApp's monospace font without wrapping. */
export const DEFAULT_TABLE_WIDTH = 38;

/**
 * Plain-text table drawn with keyboard characters (+ - |), meant to be sent
 * inside a ``` block so WhatsApp renders it monospaced. One group per day.
 */
export function planTableText(rows: PlanRow[], width = DEFAULT_TABLE_WIDTH): string {
  width = Math.max(MIN_TABLE_WIDTH, width);
  const postW = width - DAY_W - STATUS_W - 10; // 4 pipes + 6 padding spaces
  const rule = `+${'-'.repeat(DAY_W + 2)}+${'-'.repeat(postW + 2)}+${'-'.repeat(STATUS_W + 2)}+`;
  // Divider between posts on the same day (day column left open).
  const innerRule = `|${' '.repeat(DAY_W + 2)}+${'-'.repeat(postW + 2)}+${'-'.repeat(STATUS_W + 2)}+`;
  const line = (day: string, post: string, status: string) =>
    `| ${day.padEnd(DAY_W)} | ${post.padEnd(postW)} | ${status.padEnd(STATUS_W)} |`;

  const out = [rule, line('Day', 'Post', 'Status'), rule];
  rows.forEach((row, n) => {
    if (n > 0) out.push(row.day !== null ? rule : innerRule);
    const post = row.idea
      ? wrapText(`${row.idea.time ? `${row.idea.time} ` : ''}${row.idea.title}`, postW, 3)
      : ['-'];
    const label = row.idea ? (STATUS_LABEL[row.idea.status] ?? row.idea.status) : '';
    // Late posts show LATE with their real status underneath.
    const statusCells = row.overdue ? ['LATE', label] : [label];
    const dayCells = [row.day ?? '', row.day !== null && row.today ? 'today' : ''];
    const height = Math.max(post.length, dayCells[1] ? 2 : 1, statusCells.length);
    for (let i = 0; i < height; i++)
      out.push(line(dayCells[i] ?? '', post[i] ?? '', (statusCells[i] ?? '').slice(0, STATUS_W)));
  });
  out.push(rule);
  return out.join('\n');
}
