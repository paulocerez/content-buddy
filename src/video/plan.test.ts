import { describe, expect, it } from 'vitest';
import { phrases, snapToWords } from './plan.js';

const w = (word: string, start: number, end: number) => ({ word, start, end, punctuated: word });

describe('phrases', () => {
  it('breaks on pauses and sentence ends', () => {
    const ps = phrases([
      w('So', 0, 0.2),
      w('here', 0.25, 0.4),
      w('is', 0.45, 0.5),
      w('the', 0.55, 0.6),
      w('thing.', 0.65, 0.9),
      w('Pricing', 2, 2.4),
      w('matters', 2.45, 2.9),
    ]);
    expect(ps.map((p) => p.text)).toEqual(['So here is the thing.', 'Pricing matters']);
    expect(ps[1]).toMatchObject({ start: 2, end: 2.9 });
  });
});

describe('snapToWords', () => {
  const words = [w('Pricing', 2, 2.4), w('matters', 2.45, 2.9)];
  it('moves cut points just outside nearby word boundaries', () => {
    const s = snapToWords({ assetId: 'a', start: 2.1, end: 2.8, reason: '' }, words, 10);
    expect(s.start).toBeCloseTo(1.92);
    expect(s.end).toBeCloseTo(3.05);
  });
  it('leaves far-away cut points alone', () => {
    const s = snapToWords({ assetId: 'a', start: 5, end: 8, reason: '' }, words, 10);
    expect(s).toMatchObject({ start: 5, end: 8 });
  });
});
