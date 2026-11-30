import type { MetadataRoute } from "next";
import { crawlersByPurpose } from "@/lib/crawlers";
import { absolute } from "@/lib/siteMeta";

/**
 * /robots.txt (docs/seo-geo.md, ADR 0026). Everyone may crawl every page;
 * only the API is disallowed. The results pages (/check, /site with a query,
 * /check/report, /design) are kept out of indexes by their noindex meta tag,
 * and a crawler can only read that tag on a page it is allowed to fetch:
 * Google's documentation says a page blocked by robots.txt cannot show its
 * noindex. Those pages are static shells; the check itself runs in the
 * visitor's browser against /api/, which stays disallowed, so a crawl of a
 * results URL costs nothing on the server (docs/search-console.md).
 *
 * The AI search and user-fetch crawlers from lib/crawlers.ts are listed
 * explicitly so the intent is visible. Training crawlers (GPTBot, ClaudeBot,
 * Google-Extended) are not listed: the `*` rule applies to them, which means
 * allowed, until the owner decides (open question in docs/seo-geo.md).
 */
export const DISALLOW = ["/api/"];

export default function robots(): MetadataRoute.Robots {
  const explicit = [...crawlersByPurpose("search"), ...crawlersByPurpose("user")].map((c) => ({ userAgent: c.token, allow: "/", disallow: DISALLOW }));
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: DISALLOW }, ...explicit],
    sitemap: absolute("/sitemap.xml"),
  };
}
