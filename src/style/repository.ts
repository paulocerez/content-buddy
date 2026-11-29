import { and, count, countDistinct, desc, eq, sql } from 'drizzle-orm';
import { db } from '../db/client.js';
import { styleExamples } from '../db/schema/index.js';

export type StyleExample = typeof styleExamples.$inferSelect;

export async function addStyleExample(input: {
  founderId: string;
  creator: string;
  body: string;
  platform?: string;
  sourceUrl?: string | null;
}): Promise<StyleExample> {
  const [row] = await db
    .insert(styleExamples)
    .values({
      founderId: input.founderId,
      creator: input.creator.trim(),
      body: input.body.trim(),
      platform: input.platform?.trim().toLowerCase() || 'linkedin',
      sourceUrl: input.sourceUrl ?? null,
    })
    .returning();
  return row!;
}

export async function listStyleExamples(
  founderId: string,
  opts: { creator?: string; limit?: number } = {},
): Promise<StyleExample[]> {
  const where = opts.creator
    ? and(
        eq(styleExamples.founderId, founderId),
        sql`lower(${styleExamples.creator}) = lower(${opts.creator.trim()})`,
      )
    : eq(styleExamples.founderId, founderId);
  return db
    .select()
    .from(styleExamples)
    .where(where)
    .orderBy(desc(styleExamples.createdAt))
    .limit(opts.limit ?? 20);
}

export async function deleteStyleExample(founderId: string, exampleId: string): Promise<boolean> {
  const rows = await db
    .delete(styleExamples)
    .where(and(eq(styleExamples.id, exampleId), eq(styleExamples.founderId, founderId)))
    .returning({ id: styleExamples.id });
  return rows.length > 0;
}

export async function styleExampleStats(
  founderId: string,
): Promise<{ posts: number; creators: number }> {
  const [row] = await db
    .select({
      posts: count(),
      creators: countDistinct(sql`lower(${styleExamples.creator})`),
    })
    .from(styleExamples)
    .where(eq(styleExamples.founderId, founderId));
  return { posts: Number(row?.posts ?? 0), creators: Number(row?.creators ?? 0) };
}
