/**
 * Site mode, server side (ADR 0015): link extraction with linkedom, plus the
 * pure helpers re-exported from lib/siteUrls.ts. Client components must
 * import from lib/siteUrls.ts directly: linkedom cannot be bundled for the
 * browser (it pulls in canvas).
 */
import { parseHTML } from "linkedom";
import { sameSite } from "./siteUrls";

export { CONCURRENCY, crawlCandidates, MAX_CHILD_SITEMAPS, MAX_DISCOVERED, MAX_SITE_PAGES, parseSitemap, runPool, sameSite, selectPages } from "./siteUrls";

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
