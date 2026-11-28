import { and, desc, eq, inArray } from 'drizzle-orm';
import { db } from '../db/client.js';
import { videoJobs } from '../db/schema/index.js';
import { getMediaAssets, updateIdea } from '../content/repository.js';
import { enqueue, QUEUE } from '../queues/index.js';
import { storage } from '../storage/index.js';

export type VideoJob = typeof videoJobs.$inferSelect;

export async function startVideoJob(input: {
  founderId: string;
  assetIds: string[];
  brief: string;
  ideaId?: string | null;
  revisionOf?: string | null;
  feedback?: string | null;
}): Promise<VideoJob> {
  const assets = await getMediaAssets(input.founderId, input.assetIds);
  const videos = assets.filter((a) => a.kind === 'raw_video');
  if (videos.length === 0) throw new Error('No raw video assets found for the given ids');
  const [job] = await db
    .insert(videoJobs)
    .values({
      founderId: input.founderId,
      assetIds: videos.map((v) => v.id),
      brief: input.brief,
      ideaId: input.ideaId ?? null,
      revisionOf: input.revisionOf ?? null,
      feedback: input.feedback ?? null,
    })
    .returning();
  if (input.ideaId) await updateIdea(input.founderId, input.ideaId, { status: 'editing' });
  await enqueue(
    QUEUE.video,
    'render',
    { jobId: job!.id },
    { jobId: `video-${job!.id}`, attempts: 2, backoff: { type: 'exponential', delay: 30_000 } },
  );
  return job!;
}

export async function getVideoJob(founderId: string, jobId: string) {
  return db.query.videoJobs.findFirst({
    where: and(eq(videoJobs.id, jobId), eq(videoJobs.founderId, founderId)),
  });
}

export async function reviseVideoJob(founderId: string, jobId: string, feedback: string) {
  const prev = await getVideoJob(founderId, jobId);
  if (!prev) throw new Error('Video job not found');
  return startVideoJob({
    founderId,
    assetIds: prev.assetIds,
    brief: prev.brief,
    ideaId: prev.ideaId,
    revisionOf: prev.id,
    feedback,
  });
}

export async function approveVideoJob(founderId: string, jobId: string) {
  const job = await getVideoJob(founderId, jobId);
  if (!job) throw new Error('Video job not found');
  if (!job.outputAssetId) throw new Error('Video job has no rendered output yet');
  await db.update(videoJobs).set({ status: 'approved' }).where(eq(videoJobs.id, job.id));
  if (job.ideaId) await updateIdea(founderId, job.ideaId, { status: 'ready' });
  const [output] = await getMediaAssets(founderId, [job.outputAssetId]);
  const downloadUrl = output ? await storage().signedUrl(output.storagePath, 7 * 24 * 3600) : null;
  return { job, downloadUrl, postCaption: job.editPlan?.postCaption ?? null };
}

export async function listOpenVideoJobs(founderId: string) {
  return db
    .select()
    .from(videoJobs)
    .where(
      and(
        eq(videoJobs.founderId, founderId),
        inArray(videoJobs.status, [
          'queued',
          'transcribing',
          'planning',
          'rendering',
          'awaiting_feedback',
        ]),
      ),
    )
    .orderBy(desc(videoJobs.createdAt))
    .limit(10);
}

export async function updateVideoJob(id: string, patch: Partial<typeof videoJobs.$inferInsert>) {
  await db.update(videoJobs).set(patch).where(eq(videoJobs.id, id));
}
