import { createApp } from './app.js';
import { env } from './env.js';
import { logger } from './logger.js';

const app = createApp();
const server = app.listen(env.PORT, () => {
  logger.info(`Content Buddy web listening on :${env.PORT}`);
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    logger.info(`${signal} received, shutting down`);
    server.close(() => process.exit(0));
  });
}
