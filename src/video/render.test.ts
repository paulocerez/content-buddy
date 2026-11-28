import { mkdtemp, rm, stat } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildOverlayTimeline, chunkWords, DEFAULT_STYLE, renderOverlay } from './captions.js';
import type { EditPlan } from './edit-plan.js';
import { ffmpeg, probe } from './ffmpeg.js';
import { buildRenderArgs, makeWhatsAppPreview, renderEditPlan } from './render.js';

let dir: string;
let landscape: string;
let silent: string;

beforeAll(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), 'cb-render-'));
  landscape = path.join(dir, 'landscape.mp4');
  silent = path.join(dir, 'silent.mp4');
  // 6s 1280x720 test pattern with a tone, and a 3s portrait clip without audio.
  await ffmpeg([
    '-f',
    'lavfi',
    '-i',
    'testsrc2=size=1280x720:rate=30:duration=6',
    '-f',
    'lavfi',
    '-i',
    'sine=frequency=440:duration=6',
    '-c:v',
    'libx264',
    '-pix_fmt',
    'yuv420p',
    '-c:a',
    'aac',
    '-shortest',
    landscape,
  ]);
  await ffmpeg([
    '-f',
    'lavfi',
    '-i',
    'testsrc2=size=720x1280:rate=25:duration=3',
    '-c:v',
    'libx264',
    '-pix_fmt',
    'yuv420p',
    silent,
  ]);
});

afterAll(async () => {
  await rm(dir, { recursive: true, force: true });
});

const plan: EditPlan = {
  title: 'Test cut',
  segments: [
    { assetId: 'L', start: 3, end: 5, reason: 'hook first' },
    { assetId: 'S', start: 0.5, end: 2, reason: 'b-roll' },
    { assetId: 'L', start: 0, end: 1.5, reason: 'context' },
  ],
  hookText: 'Nobody tells you this',
  captions: true,
  aspect: '9:16',
  cropFocus: 'center',
  postCaption: 'caption',
  notes: 'notes',
};

describe('buildRenderArgs', () => {
  it('generates silent audio for assets without an audio stream', async () => {
    const args = buildRenderArgs({
      plan,
      assets: [
        { id: 'L', path: landscape, probe: await probe(landscape) },
        { id: 'S', path: silent, probe: await probe(silent) },
      ],
      overlayList: null,
      outputPath: 'out.mp4',
    });
    const graph = args[args.indexOf('-filter_complex') + 1]!;
    expect(graph).toContain('anullsrc');
    expect(graph).toContain('concat=n=3:v=1:a=1');
  });
});

describe('renderEditPlan (ffmpeg)', () => {
  it('renders a 9:16 cut with captions overlay and a WhatsApp preview', async () => {
    const words = [
      { text: 'Nobody', start: 0.2, end: 0.6 },
      { text: 'tells', start: 0.65, end: 0.9 },
      { text: 'you', start: 0.95, end: 1.1 },
      { text: 'this.', start: 1.15, end: 1.5 },
    ];
    const total = 2 + 1.5 + 1.5;
    const frames = buildOverlayTimeline(chunkWords(words), plan.hookText, total);
    const overlay = await renderOverlay(frames, 1080, 1920, DEFAULT_STYLE, dir);
    const out = path.join(dir, 'out.mp4');
    await renderEditPlan({
      plan,
      assets: [
        { id: 'L', path: landscape, probe: await probe(landscape) },
        { id: 'S', path: silent, probe: await probe(silent) },
      ],
      overlayList: overlay,
      outputPath: out,
    });
    const p = await probe(out);
    expect(p.width).toBe(1080);
    expect(p.height).toBe(1920);
    expect(p.hasAudio).toBe(true);
    expect(p.durationSec).toBeGreaterThan(total - 0.25);
    expect(p.durationSec).toBeLessThan(total + 0.25);

    const preview = path.join(dir, 'preview.mp4');
    await makeWhatsAppPreview(out, preview, total, '9:16');
    const pp = await probe(preview);
    expect(pp.width).toBe(720);
    expect((await stat(preview)).size).toBeLessThan(15 * 1024 * 1024);

    // Grab a frame inside the hook window for manual inspection.
    await ffmpeg([
      '-ss',
      '1.0',
      '-i',
      out,
      '-frames:v',
      '1',
      path.join(process.cwd(), '.context', 'render-test-frame.jpg'),
    ]).catch(() => {});
  }, 120_000);
});
