/**
 * Site mode helpers (ADR 0015): find the pages of a site from a sitemap or
 * the home page's links. Pure functions over fetched text; the route does
 * the fetching with the usual SSRF rules, and the browser checks the pages.
 */
import { parseHTML } from "linkedom";

/** Discovery keeps at most this many URLs per site. Not a check cap: the browser can check all of them. */
export const MAX_DISCOVERED = 2000;
export const CONCURRENCY = 3;
export const MAX_CHILD_SITEMAPS = 5;

/** Hostname comparison that treats www.example.com and example.com as the same site. */
export function sameSite(a: string, b: string): boolean {
  const strip = (h: string) => h.toLowerCase().replace(/^www\./, "");
  return strip(a) === strip(b);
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

/** Absolute, same-site, http(s) links from an HTML page, in document order, without duplicates. */
export function extractLinks(html: string, base: string): string[] {
  const { document } = parseHTML(html);
  const seen = new Set<string>();
  const out: string[] = [];
  const baseUrl = new URL(base);
  for (const a of Array.from(document.querySelectorAll("a[href]"))) {
    const href = (a as Element).getAttribute("href") ?? "";
    if (!href || href.startsWith("#") || /^(mailto|tel|javascript):/i.test(href)) continue;
    let url: URL;
    try {
      url = new URL(href, baseUrl);
    } catch {
      continue;
    }
    if (url.protocol !== "http:" && url.protocol !== "https:") continue;
    if (!sameSite(url.hostname, baseUrl.hostname)) continue;
    url.hash = "";
    const key = url.toString();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(key);
  }
  return out;
}

/** A site run stops at this many pages and says so. Bounds function time, not the product: it is 2,000, not 25. */
export const MAX_SITE_PAGES = 2000;

const ASSET_RE = /\.(pdf|jpe?g|png|gif|svg|webp|avif|ico|mp4|mp3|webm|zip|gz|xml|json|css|js|txt|woff2?)$/i;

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
    const key = url.toString();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(key);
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
    const key = url.toString();
    if (seen.has(key)) continue;
    seen.add(key);
    eligible += 1;
    if (pages.length < cap) pages.push(key);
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
