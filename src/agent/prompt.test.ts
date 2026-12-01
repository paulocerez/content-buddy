import { describe, expect, it } from 'vitest';
import { buildTurnContext, SYSTEM_PROMPT } from './prompt.js';
import { samplePlaybook } from '../style/playbook.test.js';

const founder = {
  name: 'Paulo',
  company: 'Acme',
  role: 'CEO',
  platforms: ['linkedin'],
  checkinCadence: 'weekdays',
  checkinHour: 9,
  weeklyCheckinDay: 1,
  language: 'en',
  timezone: 'Europe/Berlin',
  status: 'active',
} as never;

const brand = (over: Record<string, unknown> = {}) =>
  ({
    oneLiner: null,
    audience: null,
    voice: null,
    goals: null,
    pillars: [],
    dos: [],
    donts: [],
    stylePlaybook: null,
    stylePlaybookAt: null,
    stylePlaybookExampleCount: 0,
    ...over,
  }) as never;

const base = { founder, memories: [], ideas: [], openJobs: [], systemNotices: [] };

describe('buildTurnContext style playbook', () => {
  it('includes the playbook with its provenance', () => {
    const ctx = buildTurnContext({
      ...base,
      brand: brand({
        stylePlaybook: samplePlaybook,
        stylePlaybookAt: new Date('2026-11-20T10:00:00Z'),
        stylePlaybookExampleCount: 12,
      }),
      styleStats: { posts: 12, creators: 5 },
    });
    expect(ctx).toContain(
      '## Style playbook (learned from 12 creator posts, updated 2026-11-20)\nPunchy',
    );
    expect(ctx).not.toContain('refresh is queued');
  });

  it('flags a pending refresh when new examples were saved since', () => {
    const ctx = buildTurnContext({
      ...base,
      brand: brand({ stylePlaybook: samplePlaybook, stylePlaybookExampleCount: 12 }),
      styleStats: { posts: 14, creators: 6 },
    });
    expect(ctx).toContain('(14 saved now; a refresh is queued or due)');
  });

  it('notes examples that are not distilled yet, and omits the section otherwise', () => {
    expect(
      buildTurnContext({ ...base, brand: brand(), styleStats: { posts: 3, creators: 2 } }),
    ).toContain('3 example post(s) from 2 creator(s) saved; the playbook is still being learned.');
    expect(buildTurnContext({ ...base, brand: brand() })).not.toContain('Style playbook');
  });

  it('keeps the system prompt free of per-founder data', () => {
    expect(SYSTEM_PROMPT).toContain('## Style examples and playbook');
    expect(SYSTEM_PROMPT).not.toContain('Punchy');
  });
});

describe('buildTurnContext calls', () => {
  const now = new Date('2026-12-02T09:00:00Z');
  const f = (over: Record<string, unknown>) =>
    ({
      ...(founder as object),
      callPermissionUntil: null,
      callPermissionPermanent: false,
      callPermissionDeclinedAt: null,
      missedCallStreak: 0,
      ...over,
    }) as never;

  it('is omitted when calling is off', () => {
    expect(buildTurnContext({ ...base, brand: brand(), now })).not.toContain('## Calls');
  });

  it('shows permission state and booked calls', () => {
    const ctx = buildTurnContext({
      ...base,
      founder: f({ callPermissionPermanent: true, missedCallStreak: 1 }),
      brand: brand(),
      now,
      calls: {
        upcoming: [{ id: 'c1', dueAt: new Date('2026-12-03T09:00:00Z'), topic: 'weekly plan' }],
      },
    });
    expect(ctx).toContain('permission to ring them: granted (always)');
    expect(ctx).toContain('missed calls in a row: 1');
    expect(ctx).toMatch(/c1 \| .*3 Dec.* \| weekly plan/);
  });

  it('tells the agent not to re-ask after a decline', () => {
    const ctx = buildTurnContext({
      ...base,
      founder: f({ callPermissionDeclinedAt: new Date('2026-12-01T12:00:00Z') }),
      brand: brand(),
      now,
      calls: { upcoming: [] },
    });
    expect(ctx).toContain("don't re-ask unprompted");
  });
});

describe('buildTurnContext plan', () => {
  const now = new Date('2026-12-01T08:00:00Z'); // Tue 1 Dec, 09:00 Berlin
  const planned = (over: Record<string, unknown>) =>
    ({
      id: 'idea-1',
      title: 'Pricing story',
      status: 'scripted',
      platform: 'linkedin',
      format: null,
      plannedDate: '2026-12-01',
      plannedTime: null,
      ...over,
    }) as never;

  it('shows the scheduled week and planned dates on recent ideas', () => {
    const ctx = buildTurnContext({
      ...base,
      brand: brand(),
      now,
      plan: [planned({})],
      ideas: [planned({})],
    });
    expect(ctx).toContain('Tue 01 Dec (today):\n- idea-1 | scripted | linkedin | Pricing story');
    expect(ctx).toContain('idea-1 | scripted | Pricing story (planned 2026-12-01)');
  });

  it('says when nothing is planned', () => {
    expect(buildTurnContext({ ...base, brand: brand(), now })).toContain(
      'title)\n(nothing planned)',
    );
  });

  it('teaches the agent to schedule with planned_date', () => {
    expect(SYSTEM_PROMPT).toContain('planned_date');
  });
});
