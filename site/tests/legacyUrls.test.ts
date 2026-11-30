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
  if (["/check", "/check/report", "/design", "/sitemap.xml", "/robots.txt", "/opengraph-image", "/llms.txt", "/llms-full.txt", "/openapi.json"].includes(pathname)) return true;
  // Markdown twins: the home page at /index.md, every static page and every post at its path plus .md (next.config.ts rewrites).
  if (pathname === "/index.md") return true;
  const md = pathname.match(/^(.+)\.md$/);
  if (md) return served(md[1]);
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

  it("paths that were never published before 2026-11-30 got no redirect; two of them exist now as real routes", async () => {
    const redirects = await nextConfig.redirects!();
    for (const p of NEVER_PUBLISHED) expect(redirects.find((r) => r.source === p)).toBeUndefined();
    expect(served("/llms.txt")).toBe(true);
    expect(served("/posts/length.md")).toBe(true);
    expect(served("/posts/nope.md")).toBe(false);
  });

  it("the two merged explainers redirect to the posts that absorbed them", async () => {
    const redirects = await nextConfig.redirects!();
    expect(redirects.find((r) => r.source === "/posts/people-and-agents")?.destination).toBe("/posts/how-agents-read-your-site");
    expect(redirects.find((r) => r.source === "/posts/what-the-checker-cannot-tell-you")?.destination).toBe("/posts/webmcp-and-declaring-actions");
    expect(slugs).not.toContain("people-and-agents");
    expect(slugs).not.toContain("what-the-checker-cannot-tell-you");
  });
});
