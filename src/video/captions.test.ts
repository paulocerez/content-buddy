import { describe, expect, it } from 'vitest';
import { buildOverlayTimeline, chunkWords, overlaySvg, remapWords } from './captions.js';

const w = (word: string, start: number, end: number) => ({ word, start, end, punctuated: word });

describe('remapWords', () => {
  it('maps words from multiple segments onto the output timeline', () => {
    const words = new Map([
      ['a', [w('hello', 1, 1.4), w('world.', 1.5, 2), w('skip', 3, 3.5), w('later', 10, 10.5)]],
    ]);
    const out = remapWords(
      [
        { assetId: 'a', start: 1, end: 2.1, reason: '' },
        { assetId: 'a', start: 9.8, end: 11, reason: '' },
      ],
      words,
    );
    expect(out.map((x) => x.text)).toEqual(['hello', 'world.', 'later']);
    expect(out[0]!.start).toBeCloseTo(0);
    expect(out[2]!.start).toBeCloseTo(1.1 + 0.2);
  });
});

describe('chunkWords', () => {
  it('groups up to 3 words, breaks on sentence end and pauses, drops fillers', () => {
    const chunks = chunkWords(
      [
        { text: 'One', start: 0, end: 0.2 },
        { text: 'two', start: 0.25, end: 0.4 },
        { text: 'um', start: 0.45, end: 0.5 },
        { text: 'three.', start: 0.55, end: 0.8 },
        { text: 'Four', start: 0.85, end: 1 },
        { text: 'five', start: 2, end: 2.2 },
      ],
      3,
    );
    expect(chunks.map((c) => c.words.map((x) => x.text).join(' '))).toEqual([
      'One two three.',
      'Four',
      'five',
    ]);
  });
});

describe('buildOverlayTimeline', () => {
  it('covers the full duration with contiguous frames and highlights the active word', () => {
    const chunks = chunkWords([
      { text: 'a', start: 0.5, end: 0.8 },
      { text: 'b', start: 0.9, end: 1.2 },
    ]);
    const frames = buildOverlayTimeline(chunks, 'Hook!', 5, 3);
    expect(frames[0]!.start).toBe(0);
    expect(frames[frames.length - 1]!.end).toBe(5);
    for (let i = 1; i < frames.length; i++)
      expect(frames[i]!.start).toBeCloseTo(frames[i - 1]!.end);
    const atB = frames.find((f) => f.start <= 1 && f.end > 1)!;
    expect(atB.activeWord).toBe(1);
    expect(atB.hook).toBe('Hook!');
    expect(frames.find((f) => f.start >= 3)!.hook).toBeNull();
  });
});

describe('overlaySvg', () => {
  it('escapes text and colors the active word', () => {
    const svg = overlaySvg(
      {
        start: 0,
        end: 1,
        hook: 'Tom & <Jerry>',
        chunk: { words: [{ text: 'hi', start: 0, end: 1 }], start: 0, end: 1 },
        activeWord: 0,
      },
      1080,
      1920,
      { primaryColor: '#FFFFFF', highlightColor: '#FF0000', font: 'Inter' },
    );
    expect(svg).toContain('Tom &amp; &lt;Jerry&gt;');
    expect(svg).toContain('fill="#FF0000">HI<');
  });
});
