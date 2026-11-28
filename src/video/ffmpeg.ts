import { spawn } from 'node:child_process';
import { env } from '../env.js';

export interface RunResult {
  stdout: string;
  stderr: string;
}

export function run(
  bin: string,
  args: string[],
  opts: { timeoutMs?: number } = {},
): Promise<RunResult> {
  return new Promise((resolve, reject) => {
    const proc = spawn(bin, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    const out: Buffer[] = [];
    const err: Buffer[] = [];
    proc.stdout.on('data', (c: Buffer) => out.push(c));
    proc.stderr.on('data', (c: Buffer) => err.push(c));
    const timer = opts.timeoutMs
      ? setTimeout(() => proc.kill('SIGKILL'), opts.timeoutMs)
      : undefined;
    proc.on('error', reject);
    proc.on('close', (code) => {
      if (timer) clearTimeout(timer);
      const stdout = Buffer.concat(out).toString();
      const stderr = Buffer.concat(err).toString();
      if (code === 0) resolve({ stdout, stderr });
      else reject(new Error(`${bin} exited with ${code}: ${stderr.slice(-2000)}`));
    });
  });
}

export const ffmpeg = (args: string[], timeoutMs = 20 * 60_000) =>
  run(env.FFMPEG_PATH, ['-hide_banner', '-loglevel', 'error', '-y', ...args], { timeoutMs });

export interface ProbeResult {
  durationSec: number;
  width: number | null;
  height: number | null;
  /** Display rotation in degrees (phones often store portrait video rotated). */
  rotation: number;
  hasAudio: boolean;
  hasVideo: boolean;
}

interface FfprobeJson {
  format?: { duration?: string };
  streams?: Array<{
    codec_type?: string;
    width?: number;
    height?: number;
    duration?: string;
    tags?: { rotate?: string };
    side_data_list?: Array<{ rotation?: number }>;
  }>;
}

export async function probe(filePath: string): Promise<ProbeResult> {
  const { stdout } = await run(env.FFPROBE_PATH, [
    '-v',
    'error',
    '-print_format',
    'json',
    '-show_format',
    '-show_streams',
    filePath,
  ]);
  const data = JSON.parse(stdout) as FfprobeJson;
  const video = data.streams?.find((s) => s.codec_type === 'video');
  const audio = data.streams?.find((s) => s.codec_type === 'audio');
  const rotation = Number(
    video?.side_data_list?.find((d) => d.rotation !== undefined)?.rotation ??
      video?.tags?.rotate ??
      0,
  );
  const duration = Number(data.format?.duration ?? video?.duration ?? audio?.duration ?? 0);
  let width = video?.width ?? null;
  let height = video?.height ?? null;
  if (width && height && Math.abs(rotation) % 180 === 90) [width, height] = [height, width];
  return {
    durationSec: Number.isFinite(duration) ? duration : 0,
    width,
    height,
    rotation,
    hasAudio: !!audio,
    hasVideo: !!video,
  };
}

/** Downscale an image to max 1024px JPEG for sending to Claude. */
export async function toModelJpeg(inputPath: string, outputPath: string, maxSide = 1024) {
  await ffmpeg([
    '-i',
    inputPath,
    '-vf',
    `scale='min(${maxSide},iw)':'min(${maxSide},ih)':force_original_aspect_ratio=decrease`,
    '-frames:v',
    '1',
    '-q:v',
    '4',
    outputPath,
  ]);
}
