import { beforeEach, describe, expect, it } from "vitest";
import { checkRateLimit, clientKey, resetRateLimit, SITE_BUCKET } from "@/lib/ratelimit";

describe("checkRateLimit", () => {
  beforeEach(() => resetRateLimit());

  it("allows 10 checks per minute per key, then refuses", () => {
    const t0 = 1_000_000;
    for (let i = 0; i < 10; i += 1) {
      expect(checkRateLimit("a", t0 + i).allowed).toBe(true);
    }
    const refused = checkRateLimit("a", t0 + 10);
    expect(refused.allowed).toBe(false);
    expect(refused.retryAfterSeconds).toBeGreaterThan(0);
    expect(refused.retryAfterSeconds).toBeLessThanOrEqual(60);
  });

  it("keeps keys separate", () => {
    const t0 = 2_000_000;
    for (let i = 0; i < 10; i += 1) checkRateLimit("a", t0 + i);
    expect(checkRateLimit("a", t0 + 10).allowed).toBe(false);
    expect(checkRateLimit("b", t0 + 10).allowed).toBe(true);
  });

  it("keeps a separate, stricter bucket for site checks", () => {
    const t0 = 4_000_000;
    expect(checkRateLimit("site:a", t0, SITE_BUCKET).allowed).toBe(true);
    expect(checkRateLimit("site:a", t0 + 1, SITE_BUCKET).allowed).toBe(true);
    const third = checkRateLimit("site:a", t0 + 2, SITE_BUCKET);
    expect(third.allowed).toBe(false);
    expect(third.retryAfterSeconds).toBeGreaterThan(60);
    expect(checkRateLimit("a", t0 + 2).allowed).toBe(true); // page bucket untouched
  });

  it("lets the window slide", () => {
    const t0 = 3_000_000;
    for (let i = 0; i < 10; i += 1) checkRateLimit("a", t0 + i);
    expect(checkRateLimit("a", t0 + 100).allowed).toBe(false);
    expect(checkRateLimit("a", t0 + 60_001).allowed).toBe(true);
  });
});

describe("clientKey", () => {
  it("uses the first forwarded address", () => {
    expect(clientKey(new Headers({ "x-forwarded-for": "203.0.113.5, 10.0.0.1" }))).toBe("203.0.113.5");
    expect(clientKey(new Headers({ "x-real-ip": "203.0.113.9" }))).toBe("203.0.113.9");
    expect(clientKey(new Headers())).toBe("unknown");
  });
});
