/**
 * Invite a founder by WhatsApp number. They're admitted the first time they message.
 *   npm run founder:invite -- +4915112345678 "Jane Doe"
 */
import { createFounder, getFounderByWaId } from '../src/founders/repository.js';
import { pool } from '../src/db/client.js';

const [rawNumber, name] = process.argv.slice(2);
if (!rawNumber) {
  console.error('usage: npm run founder:invite -- <phone in E.164> [name]');
  process.exit(1);
}
const waId = rawNumber.replace(/[^\d]/g, '');
const existing = await getFounderByWaId(waId);
if (existing) {
  console.log(`Already exists: ${existing.id} (${existing.status})`);
} else {
  const founder = await createFounder({ waId, name: name ?? null, status: 'invited' });
  console.log(`Invited ${waId} → ${founder.id}. Ask them to message the Content Buddy number.`);
}
await pool.end();
