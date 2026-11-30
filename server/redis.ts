import { Redis } from "@upstash/redis";

/**
 * Server-only Upstash Redis client. Lives in server/ (not src/) on purpose:
 * everything under src/ is bundled into the browser, and this reads a secret
 * token. Never import it from client code.
 *
 * Reads UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN. Returns null when
 * they are unset so callers can fall back instead of crashing.
 */
export function getRedis(env: Record<string, string | undefined> = process.env): Redis | null {
  const url = env.UPSTASH_REDIS_REST_URL;
  const token = env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? new Redis({ url, token }) : null;
}
