import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import nextConfig from "../next.config";
import { LEGACY_URLS, NEVER_PUBLISHED } from "@/lib/legacyUrls";
import { STATIC_ROUTES } from "@/lib/routes";

const root = path.resolve(__dirname, "..");
const slugs = readdirSync(path.join(root, "content", "posts"))
  .filter((f) => f.endsWith(".mdx"))
  .map((f) => f.replace(/\.mdx$/, ""));

/** The paths the app serves without a redirect: static routes, noindex pages, posts and their images, files in public/. */
function served(pathname: string): boolean {
  if (STATIC_ROUTES.some((r) => r.path === pathname)) return true;
  if (["/check", "/check/report", "/design", "/sitemap.xml", "/robots.txt", "/opengraph-image"].includes(pathname)) return true;
  const post = pathname.match(/^\/posts\/([^/]+)(\/opengraph-image)?$/);
  if (post) return slugs.includes(post[1]);
  return existsSync(path.join(root, "public", pathname));
}

describe("every URL that ever existed still answers (ADR 0026)", () => {
  it("every 308 entry has a permanent redirect in next.config.ts to its target", async () => {
    const redirects = await nextConfig.redirects!();
    for (const u of LEGACY_URLS.filter((x) => x.status === 308)) {
      const r = redirects.find((x) => x.source === u.path);
      expect(r, `${u.path} has no redirect`).toBeDefined();
      expect(r!.destination).toBe(u.to);
      expect(r!.permanent).toBe(true);
    }
  });

  it("every 200 entry maps to a route, a post, an image or a public file", () => {
    for (const u of LEGACY_URLS.filter((x) => x.status === 200)) {
      const pathname = u.path.split("?")[0];
      expect(served(pathname), `${u.path} is not served by the app`).toBe(true);
    }
  });

  it("the old finding slugs are all listed", () => {
    for (const slug of ["platforms", "seo", "length", "formats", "page-types"]) {
      expect(LEGACY_URLS.find((u) => u.path === `/${slug}`)?.status).toBe(308);
    }
  });

  it("every entry has a date and a reason, and nothing is listed twice", () => {
    const seen = new Set<string>();
    for (const u of LEGACY_URLS) {
      expect(u.since).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(u.why.length).toBeGreaterThan(10);
      expect(seen.has(u.path), `${u.path} listed twice`).toBe(false);
      seen.add(u.path);
    }
  });

  it("never-published paths get no redirect and no route", async () => {
    const redirects = await nextConfig.redirects!();
    for (const p of NEVER_PUBLISHED) {
      expect(redirects.find((r) => r.source === p)).toBeUndefined();
      expect(served(p)).toBe(false);
    }
  });
});
