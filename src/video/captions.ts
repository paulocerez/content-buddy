import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import type { TranscriptWord } from '../db/schema/media.js';
import type { EditPlan } from './edit-plan.js';

/** A word placed on the output timeline. */
export interface TimedWord {
  text: string;
  start: number;
  end: number;
}

export interface Chunk {
  words: TimedWord[];
  start: number;
  end: number;
}

/**
 * Map source-asset word timestamps onto the edited output timeline. Words that
 * straddle a cut are kept if most of the word falls inside the segment.
 */
export function remapWords(
  segments: EditPlan['segments'],
  wordsByAsset: Map<string, TranscriptWord[]>,
): TimedWord[] {
  const out: TimedWord[] = [];
  let offset = 0;
  for (const seg of segments) {
    for (const w of wordsByAsset.get(seg.assetId) ?? []) {
      const overlap = Math.min(w.end, seg.end) - Math.max(w.start, seg.start);
      if (overlap <= 0 || overlap < (w.end - w.start) / 2) continue;
      const start = offset + Math.max(0, w.start - seg.start);
      const end = offset + Math.min(seg.end - seg.start, w.end - seg.start);
      out.push({ text: w.punctuated ?? w.word, start, end: Math.max(end, start + 0.05) });
    }
    offset += seg.end - seg.start;
  }
  return out;
}

const FILLERS = new Set(['um', 'uh', 'uhm', 'erm', 'hmm', 'mm']);

/** Group words into short caption chunks (≤3 words, break on pauses and sentence ends). */
export function chunkWords(words: TimedWord[], maxWords = 3, maxGap = 0.35): Chunk[] {
  const chunks: Chunk[] = [];
  let cur: TimedWord[] = [];
  const flush = () => {
    if (cur.length)
      chunks.push({ words: cur, start: cur[0]!.start, end: cur[cur.length - 1]!.end });
    cur = [];
  };
  for (const w of words) {
    if (FILLERS.has(w.text.toLowerCase().replace(/[^a-z]/g, ''))) continue;
    const prev = cur[cur.length - 1];
    if (prev && (w.start - prev.end > maxGap || cur.length >= maxWords || /[.!?]$/.test(prev.text)))
      flush();
    cur.push(w);
  }
  flush();
  return chunks;
}

export interface OverlayFrame {
  start: number;
  end: number;
  hook: string | null;
  chunk: Chunk | null;
  activeWord: number;
}

/**
 * Piecewise-constant overlay states covering [0, total]: each state is one
 * rendered PNG (hook text + current caption chunk with the active word highlighted).
 */
export function buildOverlayTimeline(
  chunks: Chunk[],
  hookText: string | null,
  total: number,
  hookDuration = 3,
): OverlayFrame[] {
  const cuts = new Set<number>([0, total]);
  if (hookText) cuts.add(Math.min(hookDuration, total));
  for (const c of chunks) {
    for (const [i, w] of c.words.entries()) {
      cuts.add(clamp(i === 0 ? c.start : w.start, total));
    }
    cuts.add(clamp(c.end, total));
  }
  const times = [...cuts].filter((t) => t >= 0 && t <= total).sort((a, b) => a - b);
  const frames: OverlayFrame[] = [];
  for (let i = 0; i < times.length - 1; i++) {
    const start = times[i]!;
    const end = times[i + 1]!;
    if (end - start < 0.01) continue;
    const mid = (start + end) / 2;
    const chunk = chunks.find((c) => mid >= c.start && mid < c.end) ?? null;
    let activeWord = -1;
    if (chunk) {
      activeWord = 0;
      chunk.words.forEach((w, idx) => {
        if (mid >= w.start) activeWord = idx;
      });
    }
    const frame: OverlayFrame = {
      start,
      end,
      hook: hookText && mid < hookDuration ? hookText : null,
      chunk,
      activeWord,
    };
    const prev = frames[frames.length - 1];
    if (
      prev &&
      prev.hook === frame.hook &&
      prev.chunk === frame.chunk &&
      prev.activeWord === frame.activeWord
    ) {
      prev.end = end;
    } else frames.push(frame);
  }
  return frames;
}

const clamp = (t: number, total: number) => Math.max(0, Math.min(t, total));

export interface CaptionStyle {
  primaryColor: string;
  highlightColor: string;
  font: string;
}

export const DEFAULT_STYLE: CaptionStyle = {
  primaryColor: '#FFFFFF',
  highlightColor: '#FFE14D',
  font: 'Inter, Helvetica Neue, Arial, sans-serif',
};

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function wrap(text: string, maxChars: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    if (line && (line + ' ' + word).length > maxChars) {
      lines.push(line);
      line = word;
    } else line = line ? `${line} ${word}` : word;
  }
  if (line) lines.push(line);
  return lines.slice(0, 4);
}

/** SVG for one overlay state. Exported for tests. */
export function overlaySvg(
  frame: OverlayFrame,
  width: number,
  height: number,
  style: CaptionStyle,
): string {
  const parts: string[] = [];
  const stroke = Math.round(width * 0.008);

  if (frame.hook) {
    const fontSize = Math.round(width * 0.062);
    const lines = wrap(frame.hook, 22);
    const lineH = fontSize * 1.25;
    const boxH = lines.length * lineH + fontSize * 0.8;
    const top = height * 0.12;
    parts.push(
      `<rect x="${width * 0.06}" y="${top}" width="${width * 0.88}" height="${boxH}" rx="${fontSize * 0.35}" fill="#000000" fill-opacity="0.72"/>`,
    );
    lines.forEach((l, i) => {
      parts.push(
        `<text x="${width / 2}" y="${top + fontSize * 0.4 + lineH * (i + 0.8)}" text-anchor="middle" font-family="${esc(style.font)}" font-weight="800" font-size="${fontSize}" fill="#FFFFFF">${esc(l)}</text>`,
      );
    });
  }

  if (frame.chunk) {
    const text = frame.chunk.words.map((w) => w.text).join(' ');
    let fontSize = Math.round(width * 0.075);
    const maxWidth = width * 0.86;
    // Rough width estimate for a heavy sans font; shrink to fit on one line.
    while (text.length * fontSize * 0.58 > maxWidth && fontSize > width * 0.04) fontSize -= 2;
    const y = height * (height > width ? 0.7 : 0.85);
    const tspans = frame.chunk.words
      .map((w, i) => {
        const color = i === frame.activeWord ? style.highlightColor : style.primaryColor;
        return `<tspan fill="${color}">${esc(w.text.toUpperCase())}</tspan>`;
      })
      .join(' ');
    parts.push(
      `<text x="${width / 2}" y="${y}" text-anchor="middle" font-family="${esc(style.font)}" font-weight="900" font-size="${fontSize}" stroke="#000000" stroke-width="${stroke}" paint-order="stroke" stroke-linejoin="round">${tspans}</text>`,
    );
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${parts.join('')}</svg>`;
}

/**
 * Render overlay states to transparent PNGs plus an ffconcat playlist that ffmpeg
 * reads as a single overlay stream. Works with ffmpeg builds lacking libass/drawtext.
 */
export async function renderOverlay(
  frames: OverlayFrame[],
  width: number,
  height: number,
  style: CaptionStyle,
  dir: string,
): Promise<string> {
  const lines = ['ffconcat version 1.0'];
  const blank = path.join(dir, 'blank.png');
  await sharp({
    create: { width, height, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
  })
    .png()
    .toFile(blank);
  const cache = new Map<string, string>();
  let last = blank;
  for (const [i, f] of frames.entries()) {
    let file = blank;
    if (f.hook || f.chunk) {
      const svg = overlaySvg(f, width, height, style);
      file = cache.get(svg) ?? path.join(dir, `ov-${String(i).padStart(5, '0')}.png`);
      if (!cache.has(svg)) {
        await sharp(Buffer.from(svg)).png().toFile(file);
        cache.set(svg, file);
      }
    }
    lines.push(`file '${file}'`, `duration ${(f.end - f.start).toFixed(3)}`);
    last = file;
  }
  // The concat demuxer ignores the last entry's duration; repeat it.
  lines.push(`file '${last}'`);
  const list = path.join(dir, 'overlay.ffconcat');
  await writeFile(list, lines.join('\n'));
  return list;
}
