import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { domainTypes, industries, modelSummary, overview, questionTypes, structure, topVsRest, unreadable } from "../scripts/research/aggregates.ts";
import { parseCsv } from "../scripts/research/csv.ts";
import { bootstrap, bootstrapDiff, logit, median, MIN_GROUP, mulberry32, ols, quantile, rate, spearman } from "../scripts/research/stats.ts";

const rows = parseCsv(readFileSync(path.resolve(__dirname, "fixtures", "research_small.csv"), "utf8"));

describe("stats", () => {
  it("is deterministic for a seed", () => {
    const a = mulberry32(1);
    const b = mulberry32(1);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });

  it("matches R's type 7 quantiles", () => {
    expect(quantile([1, 2, 3, 4, 5], 0.5)).toBe(3);
    expect(quantile([1, 2, 3, 4], 0.5)).toBe(2.5);
    expect(quantile([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 0.25)).toBe(3.25);
  });

  it("gives a bootstrap CI that contains the point estimate and is reproducible", () => {
    const xs = Array.from({ length: 200 }, (_, i) => (i * 37) % 101);
    const e1 = bootstrap(xs, median, 5, 300);
    const e2 = bootstrap(xs, median, 5, 300);
    expect(e1).toEqual(e2);
    expect(e1.lo).toBeLessThanOrEqual(e1.value);
    expect(e1.hi).toBeGreaterThanOrEqual(e1.value);
    const r = rate(xs.map((x) => x > 50));
    expect(r.value).toBeCloseTo(xs.filter((x) => x > 50).length / xs.length, 10);
  });

  it("finds a clear difference and rejects a null one", () => {
    const a = Array.from({ length: 100 }, (_, i) => 10 + (i % 10));
    const b = Array.from({ length: 100 }, (_, i) => (i % 10));
    const d = bootstrapDiff(a, b, median, 3, 300);
    expect(d.value).toBe(10);
    expect(d.lo).toBeGreaterThan(5);
    const same = bootstrapDiff(a, a, median, 3, 300);
    expect(same.lo).toBeLessThanOrEqual(0);
    expect(same.hi).toBeGreaterThanOrEqual(0);
  });

  it("computes Spearman on ranks", () => {
    expect(spearman([1, 2, 3, 4], [10, 20, 30, 40])).toBeCloseTo(1, 10);
    expect(spearman([1, 2, 3, 4], [40, 30, 20, 10])).toBeCloseTo(-1, 10);
  });

  it("recovers known OLS coefficients", () => {
    const rnd = mulberry32(9);
    const X: number[][] = [];
    const y: number[] = [];
    for (let i = 0; i < 400; i += 1) {
      const x1 = rnd() * 10;
      const x2 = rnd() > 0.5 ? 1 : 0;
      X.push([1, x1, x2]);
      y.push(2 + 3 * x1 - 1.5 * x2 + (rnd() - 0.5));
    }
    const fit = ols(X, y, ["(Intercept)", "x1", "x2"]);
    expect(fit.coefficients[1].estimate).toBeCloseTo(3, 1);
    expect(fit.coefficients[2].estimate).toBeCloseTo(-1.5, 1);
    expect(fit.r2).toBeGreaterThan(0.95);
    expect(fit.coefficients[1].p).toBeLessThan(0.001);
  });

  it("fits a logistic model with the right sign", () => {
    const rnd = mulberry32(11);
    const X: number[][] = [];
    const y: number[] = [];
    for (let i = 0; i < 600; i += 1) {
      const x = rnd() * 4 - 2;
      X.push([1, x]);
      y.push(rnd() < 1 / (1 + Math.exp(-(0.5 + 1.5 * x))) ? 1 : 0);
    }
    const fit = logit(X, y, ["(Intercept)", "x"]);
    expect(fit.coefficients[1].estimate).toBeGreaterThan(1);
    expect(fit.coefficients[1].estimate).toBeLessThan(2.2);
    expect(fit.deviance).toBeLessThan(fit.nullDeviance);
  });
});

describe("aggregates on the fixture", () => {
  it("parses the fixture", () => {
    expect(rows.length).toBeGreaterThan(700);
    expect(rows[0].platform).toBe("chatgpt");
  });

  it("suppresses small groups and never emits one under the minimum", () => {
    const qt = questionTypes(rows);
    for (const g of qt.groups) expect(g.citations as number).toBeGreaterThanOrEqual(MIN_GROUP);
    expect(qt.suppressed.length).toBeGreaterThan(0);
    for (const s of qt.suppressed) expect(s.n).toBeLessThan(MIN_GROUP);
    const dt = domainTypes(rows);
    for (const g of dt.groups) expect(g.citations as number).toBeGreaterThanOrEqual(MIN_GROUP);
  });

  it("publishes aggregates only: no domains, questions or urls", () => {
    const everything = JSON.stringify([questionTypes(rows), domainTypes(rows), industries(rows), structure(rows), unreadable(rows), topVsRest(rows), modelSummary(rows), overview(rows)]);
    expect(everything).not.toMatch(/site\d+\.com|youtube\.com|question \d+|https?:/);
  });

  it("keeps every CI around its point estimate", () => {
    const ind = industries(rows);
    for (const g of ind.groups) {
      const e = g.median_words as { value: number; lo: number; hi: number };
      expect(e.lo).toBeLessThanOrEqual(e.value);
      expect(e.hi).toBeGreaterThanOrEqual(e.value);
    }
  });

  it("splits unreadable pages into fetch failed, video and empty that add up", () => {
    const u = unreadable(rows);
    const all = u.by_platform[0];
    const sum = all.fetch_failed.value + all.video.value + all.empty.value;
    expect(sum).toBeCloseTo(all.unreadable.value, 0);
    expect(all.video.value).toBeGreaterThan(0);
  });

  it("finds the built-in top-source signal in the fixture", () => {
    const t = topVsRest(rows);
    const all = t.groups.find((g) => g.platform === "all")!;
    const words = (all.features as Record<string, { diff: { value: number } }>).words;
    expect(words.diff.value).toBeGreaterThan(0);
    const within = all.within_answer as { top_is_longer_than_median_of_rest: { value: number } };
    expect(within.top_is_longer_than_median_of_rest.value).toBeGreaterThan(50);
  });

  it("refits both models with the documented specification", () => {
    const m = modelSummary(rows);
    expect(m.specification.reference_levels.platform).toBe("chatgpt");
    expect(m.linear.coefficients.find((c) => c.term === "log_words")!.estimate).toBeGreaterThan(0);
    expect(m.logistic.base_rate).toBeGreaterThan(0);
    expect(m.logistic.accuracy).toBeGreaterThan(0);
    expect(m.linear.r2).toBeGreaterThan(0);
    expect(m.linear.r2).toBeLessThan(1);
  });

  it("reports the structure correlations inside length bands", () => {
    const s = structure(rows);
    expect(s.metrics.length).toBe(5);
    for (const m of s.metrics) expect(Math.abs(m.within_band_spearman_weighted as number)).toBeLessThanOrEqual(1);
  });
});
