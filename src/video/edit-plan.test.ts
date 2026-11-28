import { describe, expect, it } from 'vitest';
import { MAX_OUTPUT_SEC, planDuration, sanitizeEditPlan, type EditPlan } from './edit-plan.js';

const plan = (segments: EditPlan['segments']): EditPlan => ({
  title: 't',
  segments,
  hookText: null,
  captions: true,
  aspect: '9:16',
  cropFocus: 'center',
  postCaption: '',
  notes: '',
});

describe('sanitizeEditPlan', () => {
  const assets = [{ id: 'a', durationSec: 30 }];
  it('clamps to asset bounds and drops unknown/empty segments', () => {
    const out = sanitizeEditPlan(
      plan([
        { assetId: 'a', start: -1, end: 5, reason: '' },
        { assetId: 'zzz', start: 0, end: 5, reason: '' },
        { assetId: 'a', start: 10, end: 10.1, reason: '' },
        { assetId: 'a', start: 28, end: 40, reason: '' },
      ]),
      assets,
    );
    expect(out.segments.map((s) => [s.start, s.end])).toEqual([
      [0, 5],
      [28, 30],
    ]);
  });
  it('caps total output length', () => {
    const long = [{ id: 'a', durationSec: 1000 }];
    const out = sanitizeEditPlan(plan([{ assetId: 'a', start: 0, end: 900, reason: '' }]), long);
    expect(planDuration(out)).toBeCloseTo(MAX_OUTPUT_SEC);
  });
  it('throws when nothing usable remains', () => {
    expect(() =>
      sanitizeEditPlan(plan([{ assetId: 'x', start: 0, end: 3, reason: '' }]), assets),
    ).toThrow();
  });
});
