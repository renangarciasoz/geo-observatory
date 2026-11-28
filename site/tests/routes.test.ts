import { readFileSync } from "node:fs";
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
