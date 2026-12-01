import { describe, expect, it } from 'vitest';
import { addDays, formatPlan, overdueIdeas, planWindow, weekOf, type PlannedIdea } from './plan.js';

const idea = (over: Partial<PlannedIdea>): PlannedIdea => ({
  id: 'i1',
  title: 'Pricing story',
  status: 'idea',
  platform: 'linkedin',
  format: null,
  plannedDate: null,
  plannedTime: null,
  ...over,
});

describe('date helpers', () => {
  it('adds days across month and year boundaries', () => {
    expect(addDays('2026-11-30', 1)).toBe('2026-12-01');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('builds the window from the founder’s local date', () => {
    // 23:30Z on Mon 30 Nov is already Tue 1 Dec in Berlin, still Mon in LA.
    const now = new Date('2026-11-30T23:30:00Z');
    expect(planWindow(now, 'Europe/Berlin')).toEqual({ from: '2026-12-01', to: '2026-12-07' });
    expect(planWindow(now, 'America/Los_Angeles')).toEqual({
      from: '2026-11-30',
      to: '2026-12-06',
    });
    expect(planWindow(now, 'Not/AZone', 3)).toEqual({ from: '2026-11-30', to: '2026-12-02' });
  });

  it('finds the Monday–Sunday week', () => {
    expect(weekOf('2026-12-01')).toEqual({ from: '2026-11-30', to: '2026-12-06' }); // Tue
    expect(weekOf('2026-11-30')).toEqual({ from: '2026-11-30', to: '2026-12-06' }); // Mon
    expect(weekOf('2026-12-06')).toEqual({ from: '2026-11-30', to: '2026-12-06' }); // Sun
  });
});

describe('formatPlan', () => {
  const today = '2026-12-01';

  it('groups by day, sorts by time and flags overdue open ideas', () => {
    const plan = formatPlan(
      [
        idea({ id: 'b', title: 'Hiring post', plannedDate: '2026-12-03' }),
        idea({ id: 'a', title: 'Demo video', plannedDate: today, plannedTime: '17:00' }),
        idea({ id: 'c', title: 'Launch recap', plannedDate: today, plannedTime: '09:00' }),
        idea({ id: 'd', title: 'Slipped', status: 'scripted', plannedDate: '2026-11-28' }),
        idea({ id: 'e', title: 'Done', status: 'posted', plannedDate: '2026-11-29' }),
        idea({ id: 'f', title: 'Dropped', status: 'dropped', plannedDate: '2026-12-02' }),
        idea({ id: 'g', title: 'Unplanned' }),
      ],
      today,
    );
    expect(plan).toBe(
      [
        'Overdue:',
        '- Sat 28 Nov d | scripted | linkedin | Slipped',
        'Tue 01 Dec (today):',
        '- 09:00 c | idea | linkedin | Launch recap',
        '- 17:00 a | idea | linkedin | Demo video',
        'Thu 03 Dec:',
        '- b | idea | linkedin | Hiring post',
      ].join('\n'),
    );
  });

  it('shows past days in full when the window starts before today', () => {
    const plan = formatPlan(
      [idea({ id: 'p', status: 'posted', plannedDate: '2026-11-24' })],
      today,
      '2026-11-23',
    );
    expect(plan).toBe('Tue 24 Nov:\n- p | posted | linkedin | Pricing story');
  });

  it('says when nothing is planned', () => {
    expect(formatPlan([idea({})], today)).toBe('(nothing planned)');
  });

  it('overdueIdeas ignores posted, dropped and future ideas', () => {
    const ideas = [
      idea({ id: 'x', plannedDate: '2026-11-30' }),
      idea({ id: 'y', plannedDate: '2026-11-30', status: 'posted' }),
      idea({ id: 'z', plannedDate: today }),
    ];
    expect(overdueIdeas(ideas, today).map((i) => i.id)).toEqual(['x']);
  });
});
