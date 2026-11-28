/**
 * Sliding-window rate limit per client address, kept in memory.
 *
 * On Vercel each serverless instance has its own map, so this is a soft
 * limit that stops casual abuse. A shared store (Upstash, Vercel KV) is in
 * the backlog if traffic ever needs it.
 */

const WINDOW_MS = 60_000;
const LIMIT = 10;
const hits = new Map<string, number[]>();
let lastSweep = Date.now();

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export function checkRateLimit(key: string, now = Date.now()): RateLimitResult {
  if (now - lastSweep > WINDOW_MS) {
    for (const [k, times] of hits) {
      const fresh = times.filter((t) => now - t < WINDOW_MS);
      if (fresh.length === 0) hits.delete(k);
      else hits.set(k, fresh);
    }
    lastSweep = now;
  }

  const recent = (hits.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= LIMIT) {
    const oldest = recent[0];
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((oldest + WINDOW_MS - now) / 1000)),
    };
  }
  recent.push(now);
  hits.set(key, recent);
  return { allowed: true, remaining: LIMIT - recent.length, retryAfterSeconds: 0 };
}

/** Client address from the proxy headers Vercel sets. Falls back to a shared bucket. */
export function clientKey(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return headers.get("x-real-ip") ?? "unknown";
}

/** For tests only. */
export function resetRateLimit(): void {
  hits.clear();
}
