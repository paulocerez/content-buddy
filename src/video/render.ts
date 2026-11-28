import { stat } from 'node:fs/promises';
import { ffmpeg, type ProbeResult } from './ffmpeg.js';
import { planDuration, type EditPlan } from './edit-plan.js';

export interface RenderAsset {
  id: string;
  path: string;
  probe: ProbeResult;
}

export const OUTPUT_SIZE: Record<EditPlan['aspect'], { width: number; height: number }> = {
  '9:16': { width: 1080, height: 1920 },
  '1:1': { width: 1080, height: 1080 },
  '16:9': { width: 1920, height: 1080 },
};

function cropExpr(focus: EditPlan['cropFocus'], w: number, h: number): string {
  const x = focus === 'left' ? '0' : focus === 'right' ? 'in_w-out_w' : '(in_w-out_w)/2';
  const y = focus === 'top' ? '0' : focus === 'bottom' ? 'in_h-out_h' : '(in_h-out_h)/2';
  return `scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h}:${x}:${y}`;
}

/** Build the ffmpeg argument list. Pure, so it can be unit-tested. */
export function buildRenderArgs(input: {
  plan: EditPlan;
  assets: RenderAsset[];
  overlayList: string | null;
  outputPath: string;
  fps?: number;
}): string[] {
  const { plan, assets, overlayList, outputPath } = input;
  const fps = input.fps ?? 30;
  const { width, height } = OUTPUT_SIZE[plan.aspect];
  const indexById = new Map(assets.map((a, i) => [a.id, i]));
  const args: string[] = [];
  for (const a of assets) args.push('-i', a.path);
  const overlayIndex = assets.length;
  if (overlayList) args.push('-f', 'concat', '-safe', '0', '-i', overlayList);

  const filters: string[] = [];
  const pads: string[] = [];
  plan.segments.forEach((seg, i) => {
    const idx = indexById.get(seg.assetId);
    if (idx === undefined) throw new Error(`segment references unknown asset ${seg.assetId}`);
    const asset = assets[idx]!;
    const s = seg.start.toFixed(3);
    const e = seg.end.toFixed(3);
    filters.push(
      `[${idx}:v]trim=start=${s}:end=${e},setpts=PTS-STARTPTS,${cropExpr(plan.cropFocus, width, height)},fps=${fps},setsar=1,format=yuv420p[v${i}]`,
    );
    if (asset.probe.hasAudio) {
      filters.push(
        `[${idx}:a]atrim=start=${s}:end=${e},asetpts=PTS-STARTPTS,aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo[a${i}]`,
      );
    } else {
      filters.push(
        `anullsrc=r=48000:cl=stereo,atrim=duration=${(seg.end - seg.start).toFixed(3)},aformat=sample_fmts=fltp:channel_layouts=stereo[a${i}]`,
      );
    }
    pads.push(`[v${i}][a${i}]`);
  });
  filters.push(`${pads.join('')}concat=n=${plan.segments.length}:v=1:a=1[vc][ac]`);
  if (overlayList) {
    filters.push(`[${overlayIndex}:v]fps=${fps},format=rgba[ov]`);
    filters.push(`[vc][ov]overlay=0:0:eof_action=pass:format=auto,format=yuv420p[vout]`);
  } else {
    filters.push(`[vc]null[vout]`);
  }
  filters.push(`[ac]loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[aout]`);

  args.push(
    '-filter_complex',
    filters.join(';'),
    '-map',
    '[vout]',
    '-map',
    '[aout]',
    '-t',
    planDuration(plan).toFixed(3),
    '-c:v',
    'libx264',
    '-preset',
    'medium',
    '-crf',
    '20',
    '-pix_fmt',
    'yuv420p',
    '-c:a',
    'aac',
    '-b:a',
    '160k',
    '-movflags',
    '+faststart',
    outputPath,
  );
  return args;
}

export async function renderEditPlan(input: Parameters<typeof buildRenderArgs>[0]): Promise<void> {
  await ffmpeg(buildRenderArgs(input));
}

/** WhatsApp caps video at 16 MB; produce a smaller 720p copy under the limit. */
export const WHATSAPP_VIDEO_LIMIT = 15 * 1024 * 1024;

export async function makeWhatsAppPreview(
  inputPath: string,
  outputPath: string,
  durationSec: number,
  aspect: EditPlan['aspect'],
): Promise<void> {
  const scale = aspect === '16:9' ? 'scale=-2:720' : 'scale=720:-2';
  const common = ['-vf', scale, '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart'];
  await ffmpeg([
    '-i',
    inputPath,
    ...common,
    '-c:v',
    'libx264',
    '-preset',
    'veryfast',
    '-crf',
    '27',
    outputPath,
  ]);
  const { size } = await stat(outputPath);
  if (size <= WHATSAPP_VIDEO_LIMIT) return;
  // Fall back to a bitrate target that fits the limit (90% headroom, minus audio).
  const totalKbps = Math.floor(
    ((WHATSAPP_VIDEO_LIMIT * 8) / 1000 / Math.max(durationSec, 1)) * 0.9,
  );
  const videoKbps = Math.max(totalKbps - 96, 200);
  await ffmpeg([
    '-i',
    inputPath,
    ...common,
    '-c:v',
    'libx264',
    '-preset',
    'veryfast',
    '-b:v',
    `${videoKbps}k`,
    '-maxrate',
    `${videoKbps}k`,
    '-bufsize',
    `${videoKbps * 2}k`,
    outputPath,
  ]);
}
