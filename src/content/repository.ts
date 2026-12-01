import { and, asc, desc, eq, gte, inArray, lt, lte, ne, notInArray, or } from 'drizzle-orm';
import { db } from '../db/client.js';
import { contentDrafts, contentIdeas, mediaAssets } from '../db/schema/index.js';

export type Idea = typeof contentIdeas.$inferSelect;
export type IdeaStatus = Idea['status'];
export type MediaAsset = typeof mediaAssets.$inferSelect;

export async function createIdea(input: typeof contentIdeas.$inferInsert): Promise<Idea> {
  const [row] = await db.insert(contentIdeas).values(input).returning();
  return row!;
}

export async function listIdeas(
  founderId: string,
  opts: { statuses?: IdeaStatus[]; limit?: number } = {},
): Promise<Idea[]> {
  const where = opts.statuses?.length
    ? and(eq(contentIdeas.founderId, founderId), inArray(contentIdeas.status, opts.statuses))
    : and(eq(contentIdeas.founderId, founderId), ne(contentIdeas.status, 'dropped'));
  return db
    .select()
    .from(contentIdeas)
    .where(where)
    .orderBy(desc(contentIdeas.updatedAt))
    .limit(opts.limit ?? 20);
}

/**
 * Ideas planned within [from, to] (local dates), ordered by date and time.
 * With includeOverdue, also earlier-dated ideas that were never posted.
 */
export async function listPlannedIdeas(
  founderId: string,
  opts: { from: string; to: string; includeOverdue?: boolean },
): Promise<Idea[]> {
  const inRange = and(
    gte(contentIdeas.plannedDate, opts.from),
    lte(contentIdeas.plannedDate, opts.to),
    ne(contentIdeas.status, 'dropped'),
  );
  const overdue = and(
    lt(contentIdeas.plannedDate, opts.from),
    notInArray(contentIdeas.status, ['posted', 'dropped']),
  );
  return db
    .select()
    .from(contentIdeas)
    .where(
      and(
        eq(contentIdeas.founderId, founderId),
        opts.includeOverdue ? or(inRange, overdue) : inRange,
      ),
    )
    .orderBy(asc(contentIdeas.plannedDate), asc(contentIdeas.plannedTime))
    .limit(60);
}

export async function getIdea(founderId: string, ideaId: string): Promise<Idea | undefined> {
  return db.query.contentIdeas.findFirst({
    where: and(eq(contentIdeas.id, ideaId), eq(contentIdeas.founderId, founderId)),
  });
}

export async function updateIdea(
  founderId: string,
  ideaId: string,
  patch: Partial<typeof contentIdeas.$inferInsert>,
): Promise<Idea | undefined> {
  const [row] = await db
    .update(contentIdeas)
    .set(patch)
    .where(and(eq(contentIdeas.id, ideaId), eq(contentIdeas.founderId, founderId)))
    .returning();
  return row;
}

export async function saveDraft(input: typeof contentDrafts.$inferInsert) {
  let version = 1;
  if (input.ideaId) {
    const prev = await db.query.contentDrafts.findFirst({
      where: and(
        eq(contentDrafts.ideaId, input.ideaId),
        eq(contentDrafts.platform, input.platform),
      ),
      orderBy: desc(contentDrafts.version),
    });
    version = (prev?.version ?? 0) + 1;
  }
  const [row] = await db
    .insert(contentDrafts)
    .values({ ...input, version })
    .returning();
  return row!;
}

export async function listDrafts(founderId: string, ideaId?: string, limit = 10) {
  return db
    .select()
    .from(contentDrafts)
    .where(
      ideaId
        ? and(eq(contentDrafts.founderId, founderId), eq(contentDrafts.ideaId, ideaId))
        : eq(contentDrafts.founderId, founderId),
    )
    .orderBy(desc(contentDrafts.createdAt))
    .limit(limit);
}

export async function listMedia(
  founderId: string,
  opts: { kinds?: MediaAsset['kind'][]; limit?: number } = {},
): Promise<MediaAsset[]> {
  return db
    .select()
    .from(mediaAssets)
    .where(
      opts.kinds?.length
        ? and(eq(mediaAssets.founderId, founderId), inArray(mediaAssets.kind, opts.kinds))
        : eq(mediaAssets.founderId, founderId),
    )
    .orderBy(desc(mediaAssets.createdAt))
    .limit(opts.limit ?? 20);
}

export async function getMediaAssets(founderId: string, ids: string[]): Promise<MediaAsset[]> {
  if (ids.length === 0) return [];
  return db
    .select()
    .from(mediaAssets)
    .where(and(eq(mediaAssets.founderId, founderId), inArray(mediaAssets.id, ids)));
}

export async function createMediaAsset(
  input: typeof mediaAssets.$inferInsert,
): Promise<MediaAsset> {
  const [row] = await db.insert(mediaAssets).values(input).returning();
  return row!;
}

export async function updateMediaAsset(
  id: string,
  patch: Partial<typeof mediaAssets.$inferInsert>,
) {
  await db.update(mediaAssets).set(patch).where(eq(mediaAssets.id, id));
}
