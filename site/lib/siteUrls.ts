/**
 * Site mode helpers with no server-only imports (ADR 0015): URL filtering,
 * sitemap parsing, the worker pool. Safe for the browser bundle. The
 * linkedom-based link extraction lives in lib/site.ts, server side only.
 */

/** Discovery keeps at most this many URLs per site. Not a check cap: the browser can check all of them. */
export const MAX_DISCOVERED = 2000;
export const CONCURRENCY = 3;
export const MAX_CHILD_SITEMAPS = 5;
/** A site run stops at this many pages and says so. Bounds function time, not the product: it is 2,000, not 25. */
export const MAX_SITE_PAGES = 2000;

const ASSET_RE = /\.(pdf|jpe?g|png|gif|svg|webp|avif|ico|mp4|mp3|webm|zip|gz|xml|json|css|js|txt|woff2?)$/i;

/** Hostname comparison that treats www.example.com and example.com as the same site. */
export function sameSite(a: string, b: string): boolean {
  const strip = (h: string) => h.toLowerCase().replace(/^www\./, "");
  return strip(a) === strip(b);
}

/**
 * The identity of a page for a site run: scheme, `www.` and a trailing slash
 * do not make a new page, so /bad-credit-loans and /bad-credit-loans/ are
 * checked once. The query string stays (it can be a different page). Returns
 * the input when it is not a URL.
 */
export function pageKey(url: string): string {
  try {
    const u = new URL(url);
    const host = u.hostname.toLowerCase().replace(/^www\./, "");
    const path = u.pathname.length > 1 ? u.pathname.replace(/\/+$/, "") : "/";
    return `${host}${path}${u.search}`;
  } catch {
    return url;
  }
}

/** <loc> entries of a urlset, and nested sitemap locations of a sitemapindex. */
export function parseSitemap(xml: string): { urls: string[]; sitemaps: string[] } {
  const urls: string[] = [];
  const sitemaps: string[] = [];
  const isIndex = /<sitemapindex[\s>]/i.test(xml);
  const re = /<loc>\s*([^<\s]+)\s*<\/loc>/gi;
  let match: RegExpExecArray | null;
  while ((match = re.exec(xml)) !== null) {
    const loc = match[1].replace(/&amp;/g, "&").trim();
    if (isIndex) sitemaps.push(loc);
    else urls.push(loc);
  }
  return { urls, sitemaps };
}

/**
 * Links worth following from a checked page: same site, http(s), no query
 * string (faceted navigation and tracking parameters would never end), no
 * assets, no fragment. The sitemap keeps its query-string URLs; this is only
 * for links found by crawling.
 */
export function crawlCandidates(links: string[], host: string): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of links) {
    let url: URL;
    try {
      url = new URL(raw);
    } catch {
      continue;
    }
    if (url.protocol !== "http:" && url.protocol !== "https:") continue;
    if (!sameSite(url.hostname, host)) continue;
    if (url.search) continue;
    if (ASSET_RE.test(url.pathname)) continue;
    url.hash = "";
    const key = pageKey(url.toString());
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(url.toString());
  }
  return out;
}

/** Keeps same-site http(s) URLs, drops obvious non-pages, dedupes, caps at `cap`. */
export function selectPages(candidates: string[], host: string, cap = MAX_DISCOVERED): { pages: string[]; skipped: number } {
  const seen = new Set<string>();
  const pages: string[] = [];
  let eligible = 0;
  for (const raw of candidates) {
    let url: URL;
    try {
      url = new URL(raw);
    } catch {
      continue;
    }
    if (url.protocol !== "http:" && url.protocol !== "https:") continue;
    if (!sameSite(url.hostname, host)) continue;
    if (ASSET_RE.test(url.pathname)) continue;
    url.hash = "";
    const key = pageKey(url.toString());
    if (seen.has(key)) continue;
    seen.add(key);
    eligible += 1;
    if (pages.length < cap) pages.push(url.toString());
  }
  return { pages, skipped: Math.max(0, eligible - pages.length) };
}

/** Runs `worker` over `items` with at most `limit` in flight; stops starting new items once `stopped()` is true. */
export async function runPool<T, R>(items: T[], limit: number, worker: (item: T, index: number) => Promise<R>, stopped: () => boolean = () => false): Promise<R[]> {
  const results: R[] = [];
  let index = 0;
  const next = async (): Promise<void> => {
    for (;;) {
      const i = index;
      index += 1;
      if (i >= items.length || stopped()) return;
      results[i] = await worker(items[i], i);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => next()));
  return results.filter((r) => r !== undefined);
}
