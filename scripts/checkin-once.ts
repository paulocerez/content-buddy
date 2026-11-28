/**
 * Send a check-in right now, bypassing the schedule.
 *   npm run checkin:once -- <founderId> [daily|weekly]
 */
import { triggerCheckinNow } from '../src/checkins/service.js';
import { pool } from '../src/db/client.js';
import { closeQueues } from '../src/queues/index.js';

const [founderId, kind = 'daily'] = process.argv.slice(2);
if (!founderId || (kind !== 'daily' && kind !== 'weekly')) {
  console.error('usage: npm run checkin:once -- <founderId> [daily|weekly]');
  process.exit(1);
}
await triggerCheckinNow(founderId, kind);
console.log('Check-in sent.');
await closeQueues();
await pool.end();
process.exit(0);
