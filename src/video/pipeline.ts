import { mkdir, readFile, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import {
  createMediaAsset,
  getMediaAssets,
  updateMediaAsset,
  type MediaAsset,
} from '../content/repository.js';
import { env } from '../env.js';
import { getBrandProfile, getFounder, type Founder } from '../founders/repository.js';
import { transcribe } from '../lib/deepgram.js';
import { errMsg, logger } from '../logger.js';
import { storage, mediaKey } from '../storage/index.js';
import {
  isWindowOpen,
  sendButtons,
  sendTemplate,
  sendText,
  sendVideo,
} from '../whatsapp/outbound.js';
import {
  buildOverlayTimeline,
  chunkWords,
  DEFAULT_STYLE,
  remapWords,
  renderOverlay,
} from './captions.js';
import { planDuration } from './edit-plan.js';
import { ffmpeg, probe, type ProbeResult } from './ffmpeg.js';
import { planEdit, type PlanAsset } from './plan.js';
import { makeWhatsAppPreview, OUTPUT_SIZE, renderEditPlan } from './render.js';
import { getVideoJob, updateVideoJob, type VideoJob } from './service.js';
import { db } from '../db/client.js';
import { videoJobs } from '../db/schema/index.js';
import { eq } from 'drizzle-orm';

async function ensureTranscript(asset: MediaAsset, localPath: string, dir: string) {
  if (asset.transcriptWords) return asset.transcriptWords;
  const audio = path.join(dir, `${asset.id}.mp3`);
  await ffmpeg([
    '-i',
    localPath,
    '-vn',
    '-ac',
    '1',
    '-ar',
    '16000',
    '-c:a',
    'libmp3lame',
    '-b:a',
    '64k',
    audio,
  ]);
  const t = await transcribe(await readFile(audio), 'audio/mpeg');
  const words = t?.words ?? [];
  await updateMediaAsset(asset.id, { transcriptText: t?.text ?? '', transcriptWords: words });
  return words;
}

export async function processVideoJob(jobId: string): Promise<void> {
  const job = await db.query.videoJobs.findFirst({ where: eq(videoJobs.id, jobId) });
  if (!job || job.status === 'approved' || job.status === 'awaiting_feedback') return;
  const founder = await getFounder(job.founderId);
  if (!founder) return;

  const dir = path.join(env.WORK_DIR, 'jobs', job.id);
  await mkdir(dir, { recursive: true });
  try {
    await updateVideoJob(job.id, { status: 'transcribing', error: null });
    const assets = await getMediaAssets(founder.id, job.assetIds);
    const ordered = job.assetIds
      .map((id) => assets.find((a) => a.id === id))
      .filter((a): a is MediaAsset => !!a);
    if (!ordered.length) throw new Error('Source footage no longer exists');

    const local: {
      asset: MediaAsset;
      path: string;
      probe: ProbeResult;
      words: PlanAsset['words'];
    }[] = [];
    for (const asset of ordered) {
      const p = path.join(dir, `${asset.id}${path.extname(asset.storagePath) || '.mp4'}`);
      await storage().download(asset.storagePath, p);
      const pr = await probe(p);
      if (!pr.hasVideo) throw new Error(`Asset ${asset.id} has no video stream`);
      const words = pr.hasAudio ? await ensureTranscript(asset, p, dir) : [];
      local.push({ asset, path: p, probe: pr, words });
    }

    await updateVideoJob(job.id, { status: 'planning' });
    const previous = job.revisionOf ? await getVideoJob(founder.id, job.revisionOf) : null;
    const plan = await planEdit({
      founder,
      brand: await getBrandProfile(founder.id),
      brief: job.brief,
      assets: local.map((l) => ({
        id: l.asset.id,
        path: l.path,
        durationSec: l.probe.durationSec,
        width: l.probe.width,
        height: l.probe.height,
        words: l.words,
      })),
      workDir: dir,
      previousPlan: previous?.editPlan ?? null,
      feedback: job.feedback,
    });
    await updateVideoJob(job.id, { status: 'rendering', editPlan: plan });

    const { width, height } = OUTPUT_SIZE[plan.aspect];
    const total = planDuration(plan);
    let overlayList: string | null = null;
    if (plan.captions || plan.hookText) {
      const words = plan.captions
        ? remapWords(plan.segments, new Map(local.map((l) => [l.asset.id, l.words])))
        : [];
      const brand = await getBrandProfile(founder.id);
      const frames = buildOverlayTimeline(chunkWords(words), plan.hookText, total);
      overlayList = await renderOverlay(
        frames,
        width,
        height,
        { ...DEFAULT_STYLE, ...(brand.captionStyle ?? {}) },
        dir,
      );
    }

    const outPath = path.join(dir, 'output.mp4');
    await renderEditPlan({
      plan,
      assets: local.map((l) => ({ id: l.asset.id, path: l.path, probe: l.probe })),
      overlayList,
      outputPath: outPath,
    });
    const previewPath = path.join(dir, 'preview.mp4');
    await makeWhatsAppPreview(outPath, previewPath, total, plan.aspect);

    const outKey = mediaKey(founder.id, 'mp4', 'rendered');
    const previewKey = mediaKey(founder.id, 'mp4', 'preview');
    await storage().putFile(outKey, outPath, 'video/mp4');
    await storage().putFile(previewKey, previewPath, 'video/mp4');
    const output = await createMediaAsset({
      founderId: founder.id,
      kind: 'rendered',
      storagePath: outKey,
      mimeType: 'video/mp4',
      filename: `${plan.title}.mp4`,
      sizeBytes: (await stat(outPath)).size,
      durationSec: total,
      width,
      height,
    });
    const preview = await createMediaAsset({
      founderId: founder.id,
      kind: 'preview',
      storagePath: previewKey,
      mimeType: 'video/mp4',
      sizeBytes: (await stat(previewPath)).size,
      durationSec: total,
    });
    await updateVideoJob(job.id, {
      status: 'awaiting_feedback',
      outputAssetId: output.id,
      previewAssetId: preview.id,
    });

    const fresh = await getFounder(founder.id);
    await deliverPreview(fresh ?? founder, { ...job, editPlan: plan, previewAssetId: preview.id });
  } catch (error) {
    logger.error({ err: errMsg(error), jobId: job.id }, '[video] job failed');
    await updateVideoJob(job.id, { status: 'failed', error: errMsg(error) });
    const fresh = (await getFounder(founder.id)) ?? founder;
    if (isWindowOpen(fresh)) {
      await sendText(
        fresh,
        `I couldn't finish that video edit (${errMsg(error).slice(0, 160)}). Want me to try again, or send the clip another way?`,
      ).catch(() => {});
    }
    throw error;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

/** Send the preview with Approve / Revise buttons, or a template if the window is closed. */
export async function deliverPreview(
  founder: Founder,
  job: Pick<VideoJob, 'id' | 'editPlan' | 'previewAssetId'>,
) {
  const plan = job.editPlan;
  if (!plan || !job.previewAssetId) throw new Error('job has no preview yet');
  if (!isWindowOpen(founder)) {
    await sendTemplate(founder, 'videoReady', [founder.name ?? 'there', plan.title]);
    return 'template' as const;
  }
  const [preview] = await getMediaAssets(founder.id, [job.previewAssetId]);
  if (!preview) throw new Error('preview asset missing');
  const caption = `*${plan.title}*\n${plan.notes}`.slice(0, 1000);
  await sendVideo(
    founder,
    {
      buffer: await storage().get(preview.storagePath),
      mimeType: 'video/mp4',
      filename: 'preview.mp4',
    },
    caption,
    preview.id,
  );
  await sendButtons(
    founder,
    `Suggested caption:\n\n${plan.postCaption}`.slice(0, 1024),
    [
      { id: `video:approve:${job.id}`, title: 'Approve' },
      { id: `video:revise:${job.id}`, title: 'Change something' },
    ],
    { footer: `video job ${job.id.slice(0, 8)}` },
  );
  return 'video' as const;
}
