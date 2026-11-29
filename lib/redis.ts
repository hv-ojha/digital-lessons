import { Redis } from '@upstash/redis';

let redis: Redis | null | undefined;

/** Shared Upstash client, or null when it is not configured. */
export function getRedis(): Redis | null {
  if (redis === undefined) {
    const url = process.env.UPSTASH_REDIS_REST_URL;
    const token = process.env.UPSTASH_REDIS_REST_TOKEN;
    redis = url && token ? new Redis({ url, token }) : null;
  }
  return redis;
}
