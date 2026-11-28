import { and, eq, gt, isNull } from 'drizzle-orm';
import { db } from '../db/client.js';
import { voiceSessions } from '../db/schema/index.js';
import { env } from '../env.js';
import { hashToken, newToken } from '../lib/tokens.js';

export type VoiceSession = typeof voiceSessions.$inferSelect;

const LINK_TTL_MS = 30 * 60_000;

export async function createVoiceSession(founderId: string, topic?: string) {
  const token = newToken();
  const id = crypto.randomUUID();
  const [session] = await db
    .insert(voiceSessions)
    .values({
      id,
      founderId,
      topic: topic ?? null,
      roomName: `ideation-${id}`,
      joinTokenHash: hashToken(token),
      expiresAt: new Date(Date.now() + LINK_TTL_MS),
    })
    .returning();
  return { session: session!, url: `${env.PUBLIC_BASE_URL}/call/${token}` };
}

/** Valid link = not expired and not yet joined (single-use). */
export async function findJoinableSession(token: string): Promise<VoiceSession | undefined> {
  return db.query.voiceSessions.findFirst({
    where: and(
      eq(voiceSessions.joinTokenHash, hashToken(token)),
      gt(voiceSessions.expiresAt, new Date()),
      isNull(voiceSessions.endedAt),
    ),
  });
}

export async function getVoiceSession(id: string) {
  return db.query.voiceSessions.findFirst({ where: eq(voiceSessions.id, id) });
}

export async function updateVoiceSession(
  id: string,
  patch: Partial<typeof voiceSessions.$inferInsert>,
) {
  await db.update(voiceSessions).set(patch).where(eq(voiceSessions.id, id));
}
