import type { RedisOptions } from 'bullmq';
import { Redis } from 'ioredis';
import { env } from '../env.js';

/**
 * Adapted from vetpal webhooks/redis-connection.ts. Workers wait on reconnect
 * (maxRetriesPerRequest: null, as BullMQ requires); queues fail fast.
 */
export function redisOptions(forWorker = false): RedisOptions {
  const url = new URL(env.REDIS_URL);
  return {
    host: url.hostname,
    port: Number(url.port || 6379),
    username: url.username || undefined,
    password: url.password ? decodeURIComponent(url.password) : undefined,
    tls: url.protocol === 'rediss:' ? {} : undefined,
    maxRetriesPerRequest: forWorker ? null : 3,
    enableReadyCheck: false,
    enableOfflineQueue: forWorker,
    retryStrategy: (times: number) => Math.max(Math.min(Math.exp(times), 20_000), 1_000),
  };
}

let shared: Redis | null = null;
/** Shared client for rate limits and small KV use. */
export function redis(): Redis {
  shared ??= new Redis({ ...redisOptions(true) });
  return shared;
}
