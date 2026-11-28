import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import { env } from '../env.js';
import { logger } from '../logger.js';
import * as schema from './schema/index.js';

/**
 * Neon Postgres over node-postgres. In production DATABASE_URL is Neon's pooled
 * endpoint (PgBouncer, transaction mode) with sslmode=require; pg reads SSL
 * settings from the connection string. Locally it's the docker-compose Postgres.
 */
export function createPool(connectionString = env.DATABASE_URL) {
  const p = new pg.Pool({ connectionString, max: 10, idleTimeoutMillis: 30_000 });
  // Neon scales idle computes to zero and drops idle connections; don't crash on that.
  p.on('error', (error) => logger.warn({ err: error.message }, '[db] idle client error'));
  return p;
}

export const pool = createPool();

export const db = drizzle(pool, { schema, casing: 'snake_case' });
export type Db = typeof db;
