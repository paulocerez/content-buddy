import './src/load-env.js';
import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  schema: './src/db/schema/index.ts',
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: { url: process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL ?? 'postgres://postgres:postgres@localhost:55433/content_buddy' },
  casing: 'snake_case',
});
