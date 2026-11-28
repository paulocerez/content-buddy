import { desc, eq } from 'drizzle-orm';
import { db } from '../db/client.js';
import { agentMemories, brandProfiles, founders } from '../db/schema/index.js';

export type Founder = typeof founders.$inferSelect;
export type BrandProfile = typeof brandProfiles.$inferSelect;

export async function getFounder(id: string): Promise<Founder | undefined> {
  return db.query.founders.findFirst({ where: eq(founders.id, id) });
}

export async function getFounderByWaId(waId: string): Promise<Founder | undefined> {
  return db.query.founders.findFirst({ where: eq(founders.waId, waId) });
}

export async function createFounder(input: typeof founders.$inferInsert): Promise<Founder> {
  const [row] = await db.insert(founders).values(input).returning();
  await db.insert(brandProfiles).values({ founderId: row!.id }).onConflictDoNothing();
  return row!;
}

export async function updateFounder(id: string, patch: Partial<typeof founders.$inferInsert>) {
  const [row] = await db.update(founders).set(patch).where(eq(founders.id, id)).returning();
  return row;
}

export async function getBrandProfile(founderId: string): Promise<BrandProfile> {
  const existing = await db.query.brandProfiles.findFirst({
    where: eq(brandProfiles.founderId, founderId),
  });
  if (existing) return existing;
  const [row] = await db.insert(brandProfiles).values({ founderId }).returning();
  return row!;
}

export async function updateBrandProfile(
  founderId: string,
  patch: Partial<typeof brandProfiles.$inferInsert>,
) {
  await getBrandProfile(founderId);
  const [row] = await db
    .update(brandProfiles)
    .set(patch)
    .where(eq(brandProfiles.founderId, founderId))
    .returning();
  return row!;
}

export async function addMemory(founderId: string, text: string) {
  const [row] = await db.insert(agentMemories).values({ founderId, text }).returning();
  return row!;
}

export async function listMemories(founderId: string, limit = 40) {
  return db
    .select()
    .from(agentMemories)
    .where(eq(agentMemories.founderId, founderId))
    .orderBy(desc(agentMemories.createdAt))
    .limit(limit);
}

export async function deleteMemory(founderId: string, memoryId: string) {
  const rows = await db.delete(agentMemories).where(eq(agentMemories.id, memoryId)).returning();
  return rows.filter((r) => r.founderId === founderId).length > 0;
}
