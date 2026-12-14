import "server-only";

/**
 * Fixed-window rate limiter keyed by client IP + bucket.
 * In-memory: effective per server instance. For multi-region / serverless scale, swap the
 * store for a shared one (e.g. Upstash Redis or a Supabase table) behind the same interface.
 */
const store = new Map<string, { count: number; resetAt: number }>();

export interface RateLimitResult {
  ok: boolean;
  remaining: number;
  retryAfterSec: number;
}

export function rateLimit(key: string, limit: number, windowSec: number, now = Date.now()): RateLimitResult {
  const entry = store.get(key);
  if (!entry || entry.resetAt <= now) {
    store.set(key, { count: 1, resetAt: now + windowSec * 1000 });
    if (store.size > 50_000) {
      for (const [k, v] of store) if (v.resetAt <= now) store.delete(k);
    }
    return { ok: true, remaining: limit - 1, retryAfterSec: 0 };
  }
  entry.count++;
  if (entry.count > limit) return { ok: false, remaining: 0, retryAfterSec: Math.ceil((entry.resetAt - now) / 1000) };
  return { ok: true, remaining: limit - entry.count, retryAfterSec: 0 };
}

export function clientIp(headers: Headers): string {
  return (
    headers.get("x-real-ip") ||
    headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    headers.get("cf-connecting-ip") ||
    "unknown"
  );
}
