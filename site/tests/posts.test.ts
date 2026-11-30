import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { get, getEstimate, getNumber } from "@/lib/data";
import { getAllPosts } from "@/lib/posts";

const DIR = path.resolve(__dirname, "..", "content", "posts");
const files = readdirSync(DIR).filter((f) => f.endsWith(".mdx"));

function frontmatterAndBody(text: string): { front: string; body: string } {
  const m = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(text);
  return m ? { front: m[1], body: m[2] } : { front: "", body: text };
}

/** Explainers (kind: explainer) carry no dataset numbers and no chart; the finding rules below skip them (tests/explainers.test.ts has theirs). */
function isExplainer(front: string): boolean {
  return /^kind:\s*explainer/m.test(front);
}

describe("posts", () => {
  it("has twelve posts with the required frontmatter", () => {
    expect(files.length).toBeGreaterThanOrEqual(12);
    for (const f of files) {
      const { front } = frontmatterAndBody(readFileSync(path.join(DIR, f), "utf8"));
      for (const key of ["title:", "question:", "takeaway:", "tags:", "updated:", "order:", "data:", "sources:"]) {
        expect(front, `${f} lacks ${key}`).toContain(key);
      }
      expect(front, `${f} sources need access dates`).toMatch(/accessed: \d{4}-\d{2}-\d{2}/);
    }
  });

  it("compiles every post with the MDX compiler", async () => {
    // next-mdx-remote was dropped (archived, and v6 strips the JSX expressions <Val mul={100}> needs). This is the compile step the page runs.
    const { evaluate } = await import("@mdx-js/mdx");
    const runtime = await import("react/jsx-runtime");
    for (const p of getAllPosts()) {
      const mod = await evaluate(p.body, { ...runtime, development: false });
      expect(typeof mod.default, `${p.slug} did not compile to a component`).toBe("function");
    }
  });

  it("turns YAML dates into YYYY-MM-DD strings, never Date objects", () => {
    // YAML parses an unquoted 2026-11-28 as a Date; React cannot render one (build error on /posts/seo).
    const posts = getAllPosts();
    expect(posts.length).toBeGreaterThanOrEqual(12);
    for (const p of posts) {
      expect(p.updated, `${p.slug} updated`).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(p.published, `${p.slug} published`).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(p.published <= p.updated, `${p.slug} published after updated`).toBe(true);
      for (const s of p.sources) {
        expect(typeof s.accessed, `${p.slug} source accessed`).toBe("string");
        expect(s.accessed, `${p.slug} source accessed`).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(s.url).toMatch(/^https?:\/\//);
      }
    }
  });

  it("resolves every data path used in every post", () => {
    for (const f of files) {
      const { body, front } = frontmatterAndBody(readFileSync(path.join(DIR, f), "utf8"));
      const uses = Array.from(body.matchAll(/<(Val|CI|Pct)\s+([^>]*?)\/>/g));
      if (isExplainer(front)) continue;
      expect(uses.length, `${f} uses no data components`).toBeGreaterThan(5);
      for (const m of uses) {
        const file = /f="([^"]+)"/.exec(m[2])?.[1] ?? "";
        const p = /p="([^"]+)"/.exec(m[2])?.[1] ?? "";
        if (m[1] === "Val") expect(() => getNumber(file, p), `${f}: ${file} ${p}`).not.toThrow();
        else expect(() => getEstimate(file, p), `${f}: ${file} ${p}`).not.toThrow();
      }
    }
  });

  it("references only charts that exist", async () => {
    const { CHARTS } = await import("@/components/mdx/charts");
    for (const f of files) {
      const { body } = frontmatterAndBody(readFileSync(path.join(DIR, f), "utf8"));
      for (const m of body.matchAll(/<Chart id="([^"]+)"/g)) expect(CHARTS[m[1]], `${f}: chart ${m[1]}`).toBeDefined();
    }
  });

  it("has no hand-typed statistics in prose", () => {
    // Digits followed by a unit, outside components, examples, outside boxes, links, and
    // the fixed parameters of the method (bands, minimum group size, CI level, k).
    const allowed = /(1,000 words|0 to 100|2,000 words|5,000 words|100 words|500 words|k = 3|95%|30 citations|30 pages|25 random|400 resamples|at 5%|ten times|1 is a perfect)/i;
    for (const f of files) {
      const { body } = frontmatterAndBody(readFileSync(path.join(DIR, f), "utf8"));
      const prose = body
        .replace(/<Example>[\s\S]*?<\/Example>/g, "")
        .replace(/<Outside>[\s\S]*?<\/Outside>/g, "")
        .replace(/<[^>]+>/g, "")
        .replace(/\[[^\]]*\]\([^)]*\)/g, "");
      for (const line of prose.split("\n")) {
        if (line.startsWith("#")) continue;
        const hits = line.match(/\b\d[\d,.]*\s?(%|percent|points\b|pages\b|citations\b|sources per answer|th percentile)/g);
        if (!hits) continue;
        expect(allowed.test(line) ? [] : hits, `${f}: "${line.trim().slice(0, 120)}"`).toEqual([]);
      }
    }
  });

  it("keeps outside claims in the Outside box with a source", () => {
    for (const f of files) {
      const { body, front } = frontmatterAndBody(readFileSync(path.join(DIR, f), "utf8"));
      expect(body, `${f} has no Outside box`).toContain("<Outside>");
      if (!isExplainer(front)) expect(body, `${f} has no Example`).toContain("<Example>");
      expect(front).toContain("url:");
    }
  });

  it("accessor handles filters, indexes and R-style estimates", () => {
    expect(getNumber("platform_summary", "[platform=chatgpt].answers")).toBeGreaterThan(0);
    expect(getNumber("length_curve", "[platform=chatgpt&length_band=<100].pages")).toBeGreaterThan(0);
    expect(getEstimate("format_effects", "[term=definition]").lo).not.toBeNull();
    expect(get("model_summary", "linear.coefficients[0].term")).toBe("(Intercept)");
    expect(() => get("model_summary", "nope.nope")).toThrow();
  });
});
