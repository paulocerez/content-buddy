import { describe, expect, it } from 'vitest';
import { buildPlanRows, planTableText, shortDay, wrapText } from './plan-table.js';
import type { PlannedIdea } from './plan.js';

const idea = (over: Partial<PlannedIdea>): PlannedIdea => ({
  id: 'i',
  title: 'Post',
  status: 'idea',
  platform: 'linkedin',
  format: null,
  plannedDate: null,
  plannedTime: null,
  ...over,
});

const range = { from: '2026-11-30', to: '2026-12-06' }; // Mon–Sun
const today = '2026-12-01';

describe('buildPlanRows', () => {
  const ideas = [
    idea({ title: 'Slipped', status: 'scripted', plannedDate: '2026-11-27' }),
    idea({ title: 'Old posted', status: 'posted', plannedDate: '2026-11-26' }),
    idea({ title: 'Evening', plannedDate: today, plannedTime: '18:00' }),
    idea({ title: 'Morning', plannedDate: today, plannedTime: '08:00' }),
    idea({ title: 'Monday miss', plannedDate: '2026-11-30' }),
    idea({ title: 'Dropped', status: 'dropped', plannedDate: '2026-12-02' }),
  ];
  const rows = buildPlanRows(ideas, range, today);

  it('lists every day in order, slipped posts first, posts sorted by time', () => {
    expect(rows.map((r) => `${r.date}:${r.idea?.title ?? '-'}`)).toEqual([
      '2026-11-27:Slipped',
      '2026-11-30:Monday miss',
      '2026-12-01:Morning',
      '2026-12-01:Evening',
      '2026-12-02:-',
      '2026-12-03:-',
      '2026-12-04:-',
      '2026-12-05:-',
      '2026-12-06:-',
    ]);
  });

  it('labels the day once per group and flags today and late posts', () => {
    expect(rows[2]).toMatchObject({ day: 'Tue 01', today: true, overdue: false });
    expect(rows[3]).toMatchObject({ day: null, today: true });
    expect(rows[0]).toMatchObject({ overdue: true, day: 'Fri 27' });
    expect(rows[1]).toMatchObject({ overdue: true, past: true });
  });
});

describe('wrapText', () => {
  it('wraps and ellipsizes past maxLines', () => {
    expect(wrapText('one two three', 7, 2)).toEqual(['one two', 'three']);
    expect(wrapText('aaa bbb ccc ddd eee', 7, 2)).toEqual(['aaa bbb', 'ccc...']);
    expect(wrapText('supercalifragilistic', 8, 2)).toEqual(['super...']);
  });
});

describe('planTableText', () => {
  it('draws an aligned keyboard-character table, one group per day', () => {
    const text = planTableText(
      buildPlanRows(
        [
          idea({ title: 'Customer story', status: 'recorded', plannedDate: '2026-11-30' }),
          idea({ title: 'Demo video', status: 'ready', plannedDate: today, plannedTime: '09:00' }),
        ],
        { from: '2026-11-30', to: '2026-12-02' },
        today,
      ),
    );
    expect(text).toBe(
      [
        '+--------+------------------+--------+',
        '| Day    | Post             | Status |',
        '+--------+------------------+--------+',
        '| Mon 30 | Customer story   | LATE   |',
        '|        |                  | filmed |',
        '+--------+------------------+--------+',
        '| Tue 01 | 09:00 Demo video | ready  |',
        '| today  |                  |        |',
        '+--------+------------------+--------+',
        '| Wed 02 | -                |        |',
        '+--------+------------------+--------+',
      ].join('\n'),
    );
    for (const l of text.split('\n')) expect(l).toHaveLength(38);
  });

  it('separates posts on the same day', () => {
    const text = planTableText(
      buildPlanRows(
        [
          idea({ title: 'First', plannedDate: today, plannedTime: '09:00' }),
          idea({ title: 'Second', plannedDate: today, plannedTime: '17:00' }),
        ],
        { from: today, to: today },
        today,
      ),
    );
    expect(text).toContain(
      [
        '| Tue 01 | 09:00 First      | idea   |',
        '| today  |                  |        |',
        '|        +------------------+--------+',
        '|        | 17:00 Second     | idea   |',
      ].join('\n'),
    );
  });

  it('wraps long titles inside the post cell', () => {
    const text = planTableText(
      [
        {
          date: today,
          day: shortDay(today),
          today: false,
          past: false,
          overdue: false,
          idea: {
            title: 'Hiring our first engineer: what I got wrong',
            time: null,
            status: 'idea',
          },
        },
      ],
      38,
    );
    expect(text).toContain('| Tue 01 | Hiring our first | idea   |');
    expect(text).toContain('|        | engineer: what I |        |');
    expect(text).toContain('|        | got wrong        |        |');
  });
});
