import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(__dirname, "..");
const appDir = path.join(root, "app");

/** Every page.tsx under app/, with the route it serves. */
function pages(dir = appDir, route = ""): { file: string; route: string }[] {
  const out: { file: string; route: string }[] = [];
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) {
      if (entry === "api") continue;
      out.push(...pages(full, `${route}/${entry}`));
    } else if (entry === "page.tsx") {
      out.push({ file: path.relative(root, full), route: route || "/" });
    }
  }
  return out;
}

/**
 * Every page has a self-referencing canonical through pageMetadata({ path })
 * with its own route, utility pages included; a page that is not indexable
 * says so with index: false. Nothing in between (ADR 0026).
 */
describe("canonical URLs (ADR 0026)", () => {
  const all = pages();

  it("finds the pages", () => {
    const routes = all.map((p) => p.route);
    for (const r of ["/", "/posts", "/posts/[slug]", "/methodology", "/about", "/glossary", "/benchmark", "/site", "/check", "/check/report", "/design"]) expect(routes).toContain(r);
  });

  for (const p of all) {
    it(`${p.route} has a self-referencing canonical or is noindex`, () => {
      const source = readFileSync(path.join(root, p.file), "utf8");
      const noindex = /index:\s*false/.test(source) || /noindex:\s*true/.test(source);
      const usesPageMetadata = /pageMetadata\(/.test(source);
      if (usesPageMetadata) {
        // The path passed must be this page's own route (a template for dynamic routes).
        const expected = p.route.includes("[slug]") ? "path: `" + p.route.replace("[slug]", "${") : `path: "${p.route}"`;
        expect(source, `${p.file} passes a path that is not its route`).toContain(expected);
      } else {
        expect(noindex, `${p.file} has neither pageMetadata({ path }) nor index: false`).toBe(true);
      }
    });
  }

  it("the indexable routes all use pageMetadata", () => {
    for (const r of ["/", "/posts", "/posts/[slug]", "/methodology", "/about", "/glossary", "/benchmark", "/site"]) {
      const p = all.find((x) => x.route === r)!;
      expect(readFileSync(path.join(root, p.file), "utf8")).toMatch(/pageMetadata\(/);
    }
  });
});
