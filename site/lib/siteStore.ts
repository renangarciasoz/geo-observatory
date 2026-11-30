/**
 * Site runs, kept only in the visitor's browser (ADR 0015, same rules as the
 * page history in ADR 0013): localStorage, one entry per host, wrapped in
 * try/catch, summaries only. Coming back to /site shows the saved run instead
 * of checking everything again; an unfinished run can be resumed.
 */
import { benchmarks, type Quartiles } from "./benchmarks";
import type { SitePageResult, SiteRun } from "./checkTypes";
import { get } from "./data";
import { LENGTH_BANDS, lengthBand, type LengthBand } from "./features";
import { classifyQuestion, QUESTION_TYPE_LABELS, type QuestionType } from "./questionTypes";
import type { CategoryId } from "./weights";

export const SITE_STORE_PREFIX = "geo-observatory:site:v1:";
/** How many hosts to keep. The oldest run is dropped when a new host arrives past this. */
export const MAX_SITES = 10;

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
  key(index: number): string | null;
  readonly length: number;
}

let override: StorageLike | null = null;

/** Tests pass a fake storage; the browser uses localStorage. */
export function useSiteStorage(storage: StorageLike | null): void {
  override = storage;
}

function storage(): StorageLike | null {
  if (override) return override;
  try {
    if (typeof localStorage === "undefined") return null;
    return localStorage;
  } catch {
    return null;
  }
}

/** The host a run is filed under: lower case, without `www.`. */
export function siteKey(domainOrUrl: string): string {
  let host = domainOrUrl.trim().toLowerCase();
  try {
    host = new URL(/^[a-z][a-z0-9+.-]*:/i.test(host) ? host : `https://${host}`).hostname;
  } catch {
    // keep as typed
  }
  return host.replace(/^www\./, "");
}

export function loadSiteRun(domainOrUrl: string): SiteRun | null {
  try {
    const raw = storage()?.getItem(SITE_STORE_PREFIX + siteKey(domainOrUrl));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SiteRun>;
    if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.pages) || !Array.isArray(parsed.queue)) return null;
    return parsed as SiteRun;
  } catch {
    return null;
  }
}

function listKeys(): string[] {
  const s = storage();
  if (!s) return [];
  const keys: string[] = [];
  try {
    for (let i = 0; i < s.length; i += 1) {
      const k = s.key(i);
      if (k && k.startsWith(SITE_STORE_PREFIX)) keys.push(k);
    }
  } catch {
    // ignore
  }
  return keys;
}

/** Saves a run. Drops the oldest other runs past MAX_SITES, and gives up quietly on quota or private mode. */
export function saveSiteRun(run: SiteRun): void {
  const s = storage();
  if (!s) return;
  const key = SITE_STORE_PREFIX + siteKey(run.domain);
  try {
    const others = listKeys().filter((k) => k !== key);
    if (others.length >= MAX_SITES) {
      const dated = others
        .map((k) => {
          try {
            const r = JSON.parse(s.getItem(k) ?? "null") as SiteRun | null;
            return { k, t: r?.updatedAt ?? "" };
          } catch {
            return { k, t: "" };
          }
        })
        .sort((a, b) => (a.t < b.t ? -1 : 1));
      for (const d of dated.slice(0, others.length - MAX_SITES + 1)) s.removeItem(d.k);
    }
    s.setItem(key, JSON.stringify(run));
  } catch {
    // Quota or private mode. The run still shows on the page; it just won't survive a reload.
  }
}

export function clearSiteRun(domainOrUrl: string): void {
  try {
    storage()?.removeItem(SITE_STORE_PREFIX + siteKey(domainOrUrl));
  } catch {
    // ignore
  }
}

/** Counts a run needs on every render; cheap enough to recompute. Blockers count every page; the data-backed checks count content pages only. */
export function summarize(run: Pick<SiteRun, "pages">) {
  const checked = run.pages.length;
  const content = contentPages(run).filter((p) => p.ok);
  const withBlockers = run.pages.filter((p) => p.issues.some((i) => i.severity === "blocker") || !p.ok).length;
  const withWarnings = run.pages.filter((p) => p.ok && p.issues.length > 0 && p.issues.every((i) => i.severity === "warning")).length;
  const passingAll = content.filter((p) => p.failing.length === 0).length;
  return { checked, fetched: run.pages.filter((p) => p.ok).length, content: content.length, utility: utilityPages(run).length, withBlockers, withWarnings, passingAll };
}

export type PageStatus = "clean" | "checks" | "warnings" | "blockers" | "unfetched";

export const STATUS_ORDER: PageStatus[] = ["clean", "checks", "warnings", "blockers", "unfetched"];

export const STATUS_LABELS: Record<PageStatus, string> = {
  clean: "No blockers, every check passes",
  checks: "Data-backed checks failing",
  warnings: "Warnings only",
  blockers: "Blocked",
  unfetched: "Not fetched",
};

/** One status per page, worst first: not fetched, a blocker, a warning, a failing check, clean. */
export function pageStatus(p: SitePageResult): PageStatus {
  if (!p.ok) return "unfetched";
  if (p.issues.some((i) => i.severity === "blocker")) return "blockers";
  if (p.issues.length > 0) return "warnings";
  if (p.failing.length > 0) return "checks";
  return "clean";
}

/** Pages per status, for the stacked bar on the site overview. */
export function statusBuckets(run: Pick<SiteRun, "pages">): Record<PageStatus, number> {
  const out: Record<PageStatus, number> = { clean: 0, checks: 0, warnings: 0, blockers: 0, unfetched: 0 };
  for (const p of run.pages) out[pageStatus(p)] += 1;
  return out;
}

/** Fetched pages per length band, and how many of them fail the length check (ADR 0012). */
export function pagesByBand(run: Pick<SiteRun, "pages">): { band: LengthBand; pages: number; failingLength: number }[] {
  const out = LENGTH_BANDS.map((band) => ({ band, pages: 0, failingLength: 0 }));
  for (const p of run.pages) {
    if (!p.ok || p.wordCount === null) continue;
    const row = out[LENGTH_BANDS.indexOf(lengthBand(p.wordCount))];
    row.pages += 1;
    if (p.failing.some((c) => c.id === "length")) row.failingLength += 1;
  }
  return out;
}

/** The pages that count for the score and the data-backed checks: content pages, not utility ones (lib/pageKinds.ts). Older runs have no kind and count as content. */
export function contentPages(run: Pick<SiteRun, "pages">): SitePageResult[] {
  return run.pages.filter((p) => (p.kind ?? "content") === "content");
}

export function utilityPages(run: Pick<SiteRun, "pages">): SitePageResult[] {
  return run.pages.filter((p) => p.kind === "utility");
}

/**
 * The site score (ADR 0027): the mean of every checked page's overall score,
 * a page that could not be fetched counting as 0. Utility pages count with
 * their three applicable categories. Null before the first page.
 */
export function siteScore(run: Pick<SiteRun, "pages">): number | null {
  if (run.pages.length === 0) return null;
  return Math.round(run.pages.reduce((a, p) => a + (p.score ?? 0), 0) / run.pages.length);
}

/** The site's four category scores: the mean over pages where the category applies, unfetched pages as 0 where it would apply. Null when no page has it (older runs). */
export function siteCategoryScores(run: Pick<SiteRun, "pages">): Record<CategoryId, number | null> {
  const out: Record<CategoryId, number | null> = { ai: null, crawl: null, people: null, agents: null };
  for (const id of Object.keys(out) as CategoryId[]) {
    const values: number[] = [];
    for (const p of run.pages) {
      if (!p.ok) {
        if (id === "ai" && p.kind === "utility") continue;
        values.push(0);
        continue;
      }
      if (!p.scores) continue;
      const v = p.scores[id];
      if (v !== null) values.push(v);
    }
    out[id] = values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : null;
  }
  return out;
}

export const SCORE_BUCKETS = ["0-19", "20-39", "40-59", "60-79", "80-100"] as const;

/** Pages per overall score bucket, for the distribution bars. */
export function scoreBuckets(run: Pick<SiteRun, "pages">): { bucket: (typeof SCORE_BUCKETS)[number]; pages: number }[] {
  const out = SCORE_BUCKETS.map((bucket) => ({ bucket, pages: 0 }));
  for (const p of run.pages) {
    const v = p.score ?? 0;
    out[Math.min(4, Math.floor(v / 20))].pages += 1;
  }
  return out;
}

export interface QuestionSummary {
  question: string;
  type: QuestionType;
  label: string;
  /** From question_types.json, platforms pooled. */
  medianInfluence: { value: number; lo: number | null; hi: number | null } | null;
  sourcesPerAnswer: { platform: string; value: number }[];
  /** Content pages whose title shares words with the question, best first. */
  matches: { url: string; title: string; titleMatch: number; score: number | null }[];
  /** Content pages whose title shares nothing with the question. */
  unmatched: number;
}

/** What the data says about the typed question, and which pages' titles answer it. */
export function questionSummary(run: Pick<SiteRun, "pages" | "question">): QuestionSummary | null {
  const question = run.question.trim();
  if (!question) return null;
  const type = classifyQuestion(question);
  const groups = (get("question_types", "groups") as Record<string, unknown>[]).filter((g) => g.question_type === type);
  const pooled = groups.find((g) => g.platform === "all");
  const medianInfluence = pooled ? (pooled.median_influence_pct as QuestionSummary["medianInfluence"]) : null;
  const sourcesPerAnswer = groups.filter((g) => g.platform !== "all").map((g) => ({ platform: String(g.platform), value: g.sources_per_answer as number }));
  const pages = contentPages(run).filter((p) => p.ok);
  const matches = pages
    .filter((p) => (p.titleMatch ?? 0) > 0)
    .map((p) => ({ url: p.url, title: p.title, titleMatch: p.titleMatch ?? 0, score: p.score }))
    .sort((a, b) => b.titleMatch - a.titleMatch || (b.score ?? 0) - (a.score ?? 0))
    .slice(0, 5);
  return { question, type, label: QUESTION_TYPE_LABELS[type], medianInfluence, sourcesPerAnswer, matches, unmatched: pages.length - pages.filter((p) => (p.titleMatch ?? 0) > 0).length };
}

export type SiteMetricKey = "word_count" | "headings_per_1k" | "paragraph_count" | "list_count" | "link_count" | "image_count";

/** `measured`: the metric has an exported effect and is in the score (ADR 0012, ADR 0023). The rest is context. */
export const SITE_METRICS: { key: SiteMetricKey; label: string; format: "int" | "one"; measured: boolean }[] = [
  { key: "word_count", label: "Words", format: "int", measured: true },
  { key: "headings_per_1k", label: "Headings per 1,000 words", format: "one", measured: false },
  { key: "paragraph_count", label: "Paragraphs", format: "int", measured: false },
  { key: "list_count", label: "Lists", format: "int", measured: false },
  { key: "link_count", label: "Links", format: "int", measured: false },
  { key: "image_count", label: "Images", format: "int", measured: false },
];

/** How many fetched content pages have each of the two formats in the score; null when the run predates the field. */
export function formatCounts(run: Pick<SiteRun, "pages">): { pages: number; definition: number; comparison: number } | null {
  const pages = contentPages(run).filter((p) => p.ok && p.metrics && typeof p.metrics.definition === "boolean");
  if (pages.length === 0) return null;
  return { pages: pages.length, definition: pages.filter((p) => p.metrics?.definition).length, comparison: pages.filter((p) => p.metrics?.comparison).length };
}

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/** The most common length band among fetched content pages, for the site's comparison group. */
export function dominantBand(run: Pick<SiteRun, "pages">): LengthBand | null {
  const counts = new Map<LengthBand, number>();
  for (const p of contentPages(run)) if (p.ok && p.wordCount !== null) counts.set(lengthBand(p.wordCount), (counts.get(lengthBand(p.wordCount)) ?? 0) + 1);
  let best: LengthBand | null = null;
  for (const [band, n] of counts) if (best === null || n > (counts.get(best) ?? 0)) best = band;
  return best;
}

/** The site's median per metric next to the top-source quartiles of its dominant band and industry (falls back to all industries). */
export function siteRanges(run: Pick<SiteRun, "pages" | "industry">): { key: SiteMetricKey; label: string; format: "int" | "one"; measured: boolean; value: number; top: Quartiles }[] {
  const band = dominantBand(run);
  if (!band) return [];
  const group = benchmarks.groups.find((g) => g.length_band === band && g.industry === run.industry) ?? benchmarks.groups.find((g) => g.length_band === band && g.industry === "all");
  if (!group) return [];
  const out: { key: SiteMetricKey; label: string; format: "int" | "one"; measured: boolean; value: number; top: Quartiles }[] = [];
  for (const m of SITE_METRICS) {
    const top = group.top.metrics[m.key];
    const value = median(contentPages(run).map((p) => p.metrics?.[m.key]).filter((v): v is number => typeof v === "number"));
    if (!top || value === null) continue;
    out.push({ key: m.key, label: m.label, format: m.format, measured: m.measured, value, top });
  }
  return out;
}

/** The site's one line, same shape as a page's checklist line (ADR 0012): counts, never a score. */
export function siteLine(run: Pick<SiteRun, "pages">): string {
  const s = summarize(run);
  if (s.checked === 0) return "No pages checked yet";
  return `Blockers: ${s.withBlockers} of ${s.checked} pages affected · Data-backed checks: ${s.passingAll} of ${s.content} content pages pass all`;
}
