import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { STATIC_ROUTES } from "@/lib/routes";

const root = path.resolve(__dirname, "..");
const read = (p: string) => readFileSync(path.join(root, p), "utf8");

describe("no orphan pages (docs/seo-geo.md)", () => {
  const header = read("components/SiteHeader.tsx");
  const footer = read("components/SiteFooter.tsx");
  const home = read("app/page.tsx");
  const linked = header + footer + home;
  // Links are written as JSX attributes (href="/x") or as data (href: "/x") that a map renders.
  const links = (source: string, path: string) => new RegExp(`href(="|: ")${path.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}["#?]`).test(source);

  it("every static route is linked from the header, the footer or the home page", () => {
    for (const r of STATIC_ROUTES) {
      if (r.path === "/") continue;
      expect(links(linked, r.path), `${r.path} is not linked from the header, footer or home`).toBe(true);
    }
  });

  it("the home page and the posts index are reachable from every page through the header", () => {
    expect(links(header, "/posts")).toBe(true);
    expect(header).toMatch(/<Logo/); // the logo links home
  });

  it("noindex pages stay out of the route list and the sitemap", () => {
    const paths = STATIC_ROUTES.map((r) => r.path);
    for (const p of ["/check", "/check/report", "/design"]) expect(paths).not.toContain(p);
  });

  it("every post is linked from the posts index component", () => {
    const index = read("components/PostsIndex.tsx");
    expect(index).toMatch(/\/posts\/\$\{/);
  });
});

describe("no crawlable filter or results URLs from our own links (ADR 0026)", () => {
  const walk = (dir: string): string[] => {
    const out: string[] = [];
    for (const entry of readdirSync(path.join(root, dir), { withFileTypes: true })) {
      const rel = path.join(dir, entry.name);
      if (entry.isDirectory()) out.push(...walk(rel));
      else if (/\.(tsx|mdx)$/.test(entry.name)) out.push(rel);
    }
    return out;
  };
  const files = [...walk("app"), ...walk("components"), ...walk("content")];

  it("no link points at /posts with a query string: filters live in the fragment", () => {
    for (const f of files) {
      expect(read(f), `${f} links to a /posts?... URL`).not.toMatch(/href=\{?[`"']\/posts\?/);
    }
  });

  it("every link to a result (/check?url= or /site?) carries rel=nofollow", () => {
    for (const f of files) {
      const source = read(f);
      for (const m of source.matchAll(/<(?:a|Link|Card)\b[^>]*href=(?:\{sample\}|\{?[`"'](?:\$\{sample\}|\/check\?|\/site\?))[^>]*>/g)) {
        expect(m[0], `${f}: ${m[0].slice(0, 80)}`).toMatch(/rel="[^"]*nofollow/);
      }
    }
  });
});
