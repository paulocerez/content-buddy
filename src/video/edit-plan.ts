import { z } from 'zod';

export const editSegmentSchema = z.object({
  assetId: z.string().describe('media asset id the segment is cut from'),
  start: z.number().min(0).describe('start time in seconds within the source asset'),
  end: z.number().min(0).describe('end time in seconds within the source asset'),
  reason: z.string().describe('why this segment is in the cut'),
});

export const editPlanSchema = z.object({
  title: z.string().describe('internal working title for the video'),
  segments: z.array(editSegmentSchema).min(1).describe('ordered segments to concatenate'),
  hookText: z
    .string()
    .nullable()
    .describe('short on-screen hook text overlaid for the first seconds, or null for none'),
  captions: z.boolean().describe('burn in word-by-word captions'),
  aspect: z.enum(['9:16', '1:1', '16:9']),
  cropFocus: z.enum(['center', 'left', 'right', 'top', 'bottom']),
  postCaption: z.string().describe('suggested caption text to post alongside the video'),
  notes: z.string().describe('one or two sentences explaining the editing choices to the founder'),
});

export type EditSegment = z.infer<typeof editSegmentSchema>;
export type EditPlan = z.infer<typeof editPlanSchema>;

export interface AssetBounds {
  id: string;
  durationSec: number;
}

export const MAX_OUTPUT_SEC = 180;
const MIN_SEGMENT_SEC = 0.3;

/**
 * Clamp segments into their asset bounds, drop unusable ones, and enforce the
 * output length cap. Throws when nothing usable remains.
 */
export function sanitizeEditPlan(plan: EditPlan, assets: AssetBounds[]): EditPlan {
  const byId = new Map(assets.map((a) => [a.id, a]));
  const segments: EditSegment[] = [];
  let total = 0;
  for (const seg of plan.segments) {
    const asset = byId.get(seg.assetId);
    if (!asset) continue;
    const start = Math.max(0, Math.min(seg.start, asset.durationSec));
    let end = Math.max(0, Math.min(seg.end, asset.durationSec));
    if (end - start < MIN_SEGMENT_SEC) continue;
    if (total + (end - start) > MAX_OUTPUT_SEC) end = start + (MAX_OUTPUT_SEC - total);
    if (end - start < MIN_SEGMENT_SEC) break;
    segments.push({ ...seg, start, end });
    total += end - start;
  }
  if (segments.length === 0) throw new Error('Edit plan has no usable segments');
  return { ...plan, segments };
}

export function planDuration(plan: Pick<EditPlan, 'segments'>): number {
  return plan.segments.reduce((sum, s) => sum + (s.end - s.start), 0);
}
