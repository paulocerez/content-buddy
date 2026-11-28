import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import type { BetaContentBlockParam } from '@anthropic-ai/sdk/resources/beta/messages/messages';
import { anthropic } from '../agent/client.js';
import type { TranscriptWord } from '../db/schema/media.js';
import { env } from '../env.js';
import type { BrandProfile, Founder } from '../founders/repository.js';
import { editPlanSchema, sanitizeEditPlan, type EditPlan, type EditSegment } from './edit-plan.js';
import { ffmpeg } from './ffmpeg.js';

export interface PlanAsset {
  id: string;
  path: string;
  durationSec: number;
  width: number | null;
  height: number | null;
  words: TranscriptWord[];
}

export interface Phrase {
  start: number;
  end: number;
  text: string;
}

/** Group words into timed phrases, breaking on pauses, sentence ends and length. */
export function phrases(words: TranscriptWord[], maxWords = 14, pause = 0.5): Phrase[] {
  const out: Phrase[] = [];
  let cur: TranscriptWord[] = [];
  const flush = () => {
    if (!cur.length) return;
    out.push({
      start: cur[0]!.start,
      end: cur[cur.length - 1]!.end,
      text: cur.map((w) => w.punctuated ?? w.word).join(' '),
    });
    cur = [];
  };
  for (const w of words) {
    const prev = cur[cur.length - 1];
    if (prev && (w.start - prev.end > pause || cur.length >= maxWords)) flush();
    cur.push(w);
    if (/[.!?]$/.test(w.punctuated ?? '') && cur.length >= 4) flush();
  }
  flush();
  return out;
}

const fmt = (t: number) => t.toFixed(2);

/**
 * Nudge cut points onto word boundaries so cuts never clip a word: starts move
 * to just before the nearest word start, ends to just after the nearest word end.
 */
export function snapToWords(
  seg: EditSegment,
  words: TranscriptWord[],
  duration: number,
): EditSegment {
  if (!words.length) return seg;
  const near = 0.6;
  let { start, end } = seg;
  const startWord = words.find((w) => w.end > start);
  if (startWord && Math.abs(startWord.start - start) < near)
    start = Math.max(0, startWord.start - 0.08);
  const endWord = [...words].reverse().find((w) => w.start < end);
  if (endWord && Math.abs(endWord.end - end) < near) end = Math.min(duration, endWord.end + 0.15);
  return { ...seg, start, end: Math.max(end, start + 0.3) };
}

/** Evenly spaced keyframes so Claude can judge framing and visual moments. */
export async function extractFrames(
  asset: PlanAsset,
  dir: string,
  maxFrames: number,
): Promise<{ time: number; file: string }[]> {
  const n = Math.max(2, Math.min(maxFrames, Math.ceil(asset.durationSec / 4)));
  const frames: { time: number; file: string }[] = [];
  for (let i = 0; i < n; i++) {
    const time = (asset.durationSec * (i + 0.5)) / n;
    const file = path.join(dir, `frame-${asset.id}-${i}.jpg`);
    await ffmpeg([
      '-ss',
      fmt(time),
      '-i',
      asset.path,
      '-frames:v',
      '1',
      '-vf',
      'scale=512:-2',
      '-q:v',
      '5',
      file,
    ]);
    frames.push({ time, file });
  }
  return frames;
}

const PLAN_INSTRUCTIONS = `You are an expert short-form video editor for founder-led content (LinkedIn, Instagram Reels, TikTok, YouTube Shorts).
Plan an edit of the founder's raw footage by choosing segments (source time ranges) to keep, in output order.

Editing principles:
- The first 2 seconds must hook: open on the most surprising, specific or tension-creating line, even if it was said later.
- Cut rambling, false starts, repeated takes (keep the best take), filler words and pauses longer than ~0.7s by splitting into tighter segments.
- Keep each thought complete: start segments at the beginning of a phrase and end at the end of one. Use the phrase timestamps.
- Aim for 20-60 seconds unless the brief says otherwise. Shorter and punchier beats complete.
- Use the keyframes to choose cropFocus so the speaker stays in frame after cropping to the target aspect.
- hookText: a 3-8 word on-screen hook in the founder's voice for the first 3 seconds (or null if it would distract).
- postCaption: a ready-to-post caption in the founder's voice for the target platform, with a strong first line and no hashtag spam.
- notes: one or two sentences to the founder explaining the edit, in their language.
Only use asset ids and times that exist in the material below.`;

export async function planEdit(input: {
  founder: Founder;
  brand: BrandProfile;
  brief: string;
  assets: PlanAsset[];
  workDir: string;
  previousPlan?: EditPlan | null;
  feedback?: string | null;
}): Promise<EditPlan> {
  const maxFramesPerAsset = Math.max(3, Math.floor(20 / input.assets.length));
  const content: BetaContentBlockParam[] = [];

  content.push({
    type: 'text',
    text: `<founder>\nname: ${input.founder.name ?? '-'}\ncompany: ${input.founder.company ?? '-'}\nplatforms: ${input.founder.platforms.join(', ') || '-'}\nlanguage: ${input.founder.language}\nvoice: ${input.brand.voice ?? '-'}\naudience: ${input.brand.audience ?? '-'}\n</founder>\n\n<brief>\n${input.brief}\n</brief>`,
  });

  for (const asset of input.assets) {
    const ps = phrases(asset.words);
    content.push({
      type: 'text',
      text: `<asset id="${asset.id}" duration="${fmt(asset.durationSec)}s" resolution="${asset.width ?? '?'}x${asset.height ?? '?'}">\n<transcript>\n${
        ps.length
          ? ps.map((p) => `[${fmt(p.start)}-${fmt(p.end)}] ${p.text}`).join('\n')
          : '(no speech detected)'
      }\n</transcript>\nKeyframes follow.\n</asset>`,
    });
    for (const frame of await extractFrames(asset, input.workDir, maxFramesPerAsset)) {
      content.push({ type: 'text', text: `asset ${asset.id} @ ${fmt(frame.time)}s:` });
      content.push({
        type: 'image',
        source: {
          type: 'base64',
          media_type: 'image/jpeg',
          data: (await readFile(frame.file)).toString('base64'),
        },
      });
    }
  }

  if (input.previousPlan && input.feedback) {
    content.push({
      type: 'text',
      text: `This is a revision. Previous plan:\n${JSON.stringify(input.previousPlan, null, 2)}\n\nFounder feedback to address:\n${input.feedback}`,
    });
  }
  content.push({ type: 'text', text: 'Produce the edit plan.' });

  const res = await anthropic().beta.messages.parse({
    model: env.VIDEO_PLAN_MODEL,
    max_tokens: 16000,
    thinking: { type: 'adaptive' },
    output_config: { effort: 'high', format: betaZodOutputFormat(editPlanSchema) },
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    system: PLAN_INSTRUCTIONS,
    messages: [{ role: 'user', content }],
  });
  if (res.stop_reason === 'refusal') throw new Error('The edit planner declined this footage');
  const plan = res.parsed_output;
  if (!plan) throw new Error(`Edit planner returned no plan (stop_reason=${res.stop_reason})`);

  const byId = new Map(input.assets.map((a) => [a.id, a]));
  const snapped: EditPlan = {
    ...plan,
    segments: plan.segments.map((s) => {
      const a = byId.get(s.assetId);
      return a ? snapToWords(s, a.words, a.durationSec) : s;
    }),
  };
  return sanitizeEditPlan(
    snapped,
    input.assets.map((a) => ({ id: a.id, durationSec: a.durationSec })),
  );
}
