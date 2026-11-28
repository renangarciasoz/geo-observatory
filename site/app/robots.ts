import type { MetadataRoute } from "next";
import { crawlersByPurpose } from "@/lib/crawlers";
import { absolute } from "@/lib/siteMeta";

/**
 * /robots.txt (docs/seo-geo.md). Everyone may crawl the site; the API, the
 * results pages (query strings) and the design page are not for crawlers.
 * The AI search and user-fetch crawlers from lib/crawlers.ts are listed
 * explicitly so the intent is visible. Training crawlers (GPTBot, ClaudeBot,
 * Google-Extended) are not listed: the `*` rule applies to them, which means
 * allowed, until the owner decides (open question in docs/seo-geo.md).
 */
const DISALLOW = ["/api/", "/check", "/site?", "/design"];

export default function robots(): MetadataRoute.Robots {
  const explicit = [...crawlersByPurpose("search"), ...crawlersByPurpose("user")].map((c) => ({ userAgent: c.token, allow: "/", disallow: DISALLOW }));
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: DISALLOW }, ...explicit],
    sitemap: absolute("/sitemap.xml"),
  };
}
