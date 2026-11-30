import { describe, expect, it } from "vitest";
import robots, { DISALLOW } from "../app/robots";
import { SITE_URL } from "@/lib/siteMeta";

/**
 * robots.txt disallows only the API (ADR 0026). The results pages are kept
 * out of indexes by noindex, which a crawler can only read on a page it may
 * fetch, so none of them may appear here.
 */
describe("robots.txt (ADR 0026)", () => {
  const file = robots();

  it("disallows the API and nothing else, for every listed crawler", () => {
    expect(DISALLOW).toEqual(["/api/"]);
    const rules = Array.isArray(file.rules) ? file.rules : [file.rules];
    expect(rules.length).toBeGreaterThan(1);
    for (const r of rules) {
      expect(r.allow).toBe("/");
      expect(r.disallow).toEqual(["/api/"]);
    }
  });

  it("never disallows a noindex page, so the noindex stays readable", () => {
    for (const p of ["/check", "/check/report", "/site", "/site?", "/design"]) {
      expect(DISALLOW).not.toContain(p);
    }
  });

  it("names the sitemap on the public origin", () => {
    expect(file.sitemap).toBe(`${SITE_URL}/sitemap.xml`);
  });
});
