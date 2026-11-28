import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { env } from '../env.js';
import { logger } from '../logger.js';
import { createPool } from './client.js';

// Migrations take advisory locks and run DDL in a transaction, which needs a
// direct (unpooled) Neon connection rather than the PgBouncer pooler.
const pool = createPool(env.DATABASE_URL_UNPOOLED ?? env.DATABASE_URL);
await migrate(drizzle(pool), { migrationsFolder: 'drizzle' });
logger.info('migrations applied');
await pool.end();
process.exit(0);
