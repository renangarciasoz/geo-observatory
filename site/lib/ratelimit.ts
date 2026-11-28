/**
 * Sliding-window rate limit per client address, kept in memory.
 *
 * On Vercel each serverless instance has its own map, so this is a soft
 * limit that stops casual abuse. A shared store (Upstash, Vercel KV) is in
 * the backlog if traffic ever needs it.
 *
 * Buckets: a single page check allows 10 per minute; a site discovery
 * (sitemap, robots.txt, llms.txt, home page) 10 per 10 minutes; page checks
 * that belong to a browser-driven site run 2,000 per 10 minutes (ADR 0015).
 * Keys carry a prefix so the buckets never mix.
 */

export interface Bucket {
  limit: number;
  windowMs: number;
}

export const PAGE_BUCKET: Bucket = { limit: 10, windowMs: 60_000 };
/** Site discoveries (sitemap, robots.txt, llms.txt, home page) per client address. */
export const SITE_BUCKET: Bucket = { limit: 10, windowMs: 600_000 };
/** Page checks that belong to a site run (site=1), per client address: the run's own cap of 2,000 pages, three in flight. */
export const SITE_PAGE_BUCKET: Bucket = { limit: 2000, windowMs: 600_000 };

const hits = new Map<string, number[]>();
let lastSweep = Date.now();

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export function checkRateLimit(key: string, now = Date.now(), bucket: Bucket = PAGE_BUCKET): RateLimitResult {
  if (now - lastSweep > SITE_BUCKET.windowMs) {
    for (const [k, times] of hits) {
      const fresh = times.filter((t) => now - t < SITE_BUCKET.windowMs);
      if (fresh.length === 0) hits.delete(k);
      else hits.set(k, fresh);
    }
    lastSweep = now;
  }

  const recent = (hits.get(key) ?? []).filter((t) => now - t < bucket.windowMs);
  if (recent.length >= bucket.limit) {
    const oldest = recent[0];
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((oldest + bucket.windowMs - now) / 1000)),
    };
  }
  recent.push(now);
  hits.set(key, recent);
  return { allowed: true, remaining: bucket.limit - recent.length, retryAfterSeconds: 0 };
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
