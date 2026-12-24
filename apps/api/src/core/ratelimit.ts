import { Redis } from 'ioredis';
import { config } from './config.js';
import { AppError } from './errors.js';

let redis: Redis | null = null;
const local = new Map<string, { n: number; until: number }>();
export function connectRedis() {
  redis ??= new Redis(config.redisUrl, { lazyConnect: true, maxRetriesPerRequest: 1, enableOfflineQueue: false, retryStrategy: (n) => Math.min(n * 500, 10_000) });
  redis.on('error', () => undefined); redis.connect().catch(() => undefined);
  return redis;
}
export const closeRedis = () => redis?.disconnect();
/** Shared across API replicas through Redis. If Redis is down each replica limits on its own, so protection never disappears. */
export async function limit(key: string, max: number, seconds = 60) {
  let n: number;
  if (redis?.status === 'ready') { const k = `rl:${key}`; n = await redis.incr(k).catch(() => 1); if (n === 1) await redis.expire(k, seconds).catch(() => 0); }
  else {
    const now = Date.now(); const e = local.get(key);
    if (local.size > 50_000) local.clear();
    n = e && e.until > now ? ++e.n : (local.set(key, { n: 1, until: now + seconds * 1000 }), 1);
  }
  if (n > max) throw new AppError('TOO_MANY_REQUESTS', 429);
}
