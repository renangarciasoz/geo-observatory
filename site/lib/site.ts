/**
 * Site mode helpers (ADR 0015): find up to MAX_PAGES same-host pages from a
 * sitemap or from the home page's links. Pure functions over fetched text;
 * the route does the fetching with the usual SSRF rules.
 */
import { parseHTML } from "linkedom";

export const MAX_PAGES = 25;
export const CONCURRENCY = 3;
/** Whole-site budget. Pages still queued when it runs out are reported as skipped. */
export const SITE_TIMEOUT_MS = 45_000;
export const MAX_CHILD_SITEMAPS = 2;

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

/** Keeps same-site http(s) URLs, drops obvious non-pages, dedupes, caps at MAX_PAGES. */
export function selectPages(candidates: string[], host: string, cap = MAX_PAGES): { pages: string[]; skipped: number } {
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
    if (/\.(pdf|jpe?g|png|gif|svg|webp|mp4|mp3|zip|xml|json|css|js)$/i.test(url.pathname)) continue;
    url.hash = "";
    const key = url.toString();
    if (seen.has(key)) continue;
    seen.add(key);
    eligible += 1;
    if (pages.length < cap) pages.push(key);
  }
  return { pages, skipped: Math.max(0, eligible - pages.length) };
}

/** Runs `worker` over `items` with at most `limit` in flight, stopping new starts after the deadline. */
export async function runPool<T, R>(items: T[], limit: number, deadline: number, worker: (item: T) => Promise<R>): Promise<{ results: R[]; skipped: T[] }> {
  const results: R[] = [];
  const skipped: T[] = [];
  let index = 0;
  const next = async (): Promise<void> => {
    for (;;) {
      const i = index;
      index += 1;
      if (i >= items.length) return;
      if (Date.now() > deadline) {
        skipped.push(items[i]);
        continue;
      }
      results[i] = await worker(items[i]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => next()));
  return { results: results.filter((r) => r !== undefined), skipped };
}
