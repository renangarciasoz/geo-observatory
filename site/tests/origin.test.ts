import { describe, expect, it } from "vitest";
import { assertProductionOrigin, PRODUCTION_HOSTS, SITE_URL } from "@/lib/siteMeta";

/**
 * The production origin guard (docs/search-console.md, the wrong-host
 * incident): a production build fails when NEXT_PUBLIC_SITE_URL names a host
 * outside the allowlist, and the message names the variable to fix.
 */
describe("production origin guard", () => {
  it("accepts the production host and the code's default", () => {
    expect(PRODUCTION_HOSTS).toContain("www.geo-observatory.com");
    expect(() => assertProductionOrigin("https://www.geo-observatory.com", "production")).not.toThrow();
    expect(() => assertProductionOrigin(SITE_URL, "production")).not.toThrow();
  });

  it("refuses the typo host that shipped once, naming the variable", () => {
    expect(() => assertProductionOrigin("https://www.geo-observability.com", "production")).toThrow(/NEXT_PUBLIC_SITE_URL names "www.geo-observability.com"/);
    expect(() => assertProductionOrigin("https://geo-observatory.com", "production")).toThrow(/not a production host/);
    expect(() => assertProductionOrigin("not a url", "production")).toThrow(/NEXT_PUBLIC_SITE_URL is not a URL/);
  });

  it("checks production only: previews and local builds keep their host", () => {
    expect(() => assertProductionOrigin("https://geo-observatory-abc123.vercel.app", "preview")).not.toThrow();
    expect(() => assertProductionOrigin("http://localhost:3000", undefined)).not.toThrow();
  });
});
