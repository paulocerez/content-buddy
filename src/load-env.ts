import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';

/**
 * Load .env and let it OVERRIDE inherited shell variables outside production.
 * Without this, a DATABASE_URL exported for another project in your shell
 * silently wins over this project's .env.
 */
if (
  process.env.NODE_ENV !== 'production' &&
  process.env.NODE_ENV !== 'test' &&
  existsSync('.env')
) {
  Object.assign(process.env, parseEnv(readFileSync('.env', 'utf8')));
}
