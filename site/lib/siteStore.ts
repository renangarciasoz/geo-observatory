/**
 * Site runs, kept only in the visitor's browser (ADR 0015, same rules as the
 * page history in ADR 0013): localStorage, one entry per host, wrapped in
 * try/catch, summaries only. Coming back to /site shows the saved run instead
 * of checking everything again; an unfinished run can be resumed.
 */
import type { SitePageResult, SiteRun } from "./checkTypes";
import { LENGTH_BANDS, lengthBand, type LengthBand } from "./features";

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

/** Counts a run needs on every render; cheap enough to recompute. */
export function summarize(run: Pick<SiteRun, "pages">) {
  const checked = run.pages.length;
  const fetched = run.pages.filter((p) => p.ok);
  const withBlockers = run.pages.filter((p) => p.issues.some((i) => i.severity === "blocker") || !p.ok).length;
  const withWarnings = run.pages.filter((p) => p.ok && p.issues.length > 0 && p.issues.every((i) => i.severity === "warning")).length;
  const passingAll = fetched.filter((p) => p.failing.length === 0).length;
  return { checked, fetched: fetched.length, withBlockers, withWarnings, passingAll };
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

/** The site's one line, same shape as a page's checklist line (ADR 0012): counts, never a score. */
export function siteLine(run: Pick<SiteRun, "pages">): string {
  const s = summarize(run);
  if (s.checked === 0) return "No pages checked yet";
  return `Blockers: ${s.withBlockers} of ${s.checked} pages affected · Data-backed checks: ${s.passingAll} of ${s.fetched} pages pass all`;
}
