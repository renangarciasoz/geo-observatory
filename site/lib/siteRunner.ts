"use client";

/**
 * Browser-side site run (ADR 0015). Discovers the pages through /api/site,
 * then calls /api/check for each one, three at a time. Every checked page
 * returns its same-site links, which join the queue, so the run reaches the
 * whole site, not only the sitemap. Progress is reported after every page;
 * the caller saves it (siteStore) and can stop at any time.
 */
import { summarizeA11y } from "./a11y/summary";
import { pageScores } from "./audits";
import type { CheckFailure, CheckResult, SiteDiscovery, SitePageResult } from "./checkTypes";
import { pageKind } from "./pageKinds";
import { CONCURRENCY, crawlCandidates, MAX_SITE_PAGES, pageKey } from "./siteUrls";

export async function discoverSite(domain: string, signal: AbortSignal): Promise<SiteDiscovery> {
  const res = await fetch("/api/site", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ domain }),
    signal,
    cache: "no-store",
  });
  const body = (await res.json()) as SiteDiscovery | CheckFailure;
  if (!body.ok) throw Object.assign(new Error(body.error.message), { error: body.error });
  return body;
}

export interface CheckedPage {
  page: SitePageResult;
  links: string[];
}

export async function checkOne(url: string, industry: string, question: string, signal: AbortSignal): Promise<CheckedPage> {
  const checkedAt = new Date().toISOString();
  try {
    const query = new URLSearchParams({ url, industry, site: "1" });
    if (question) query.set("q", question);
    const res = await fetch(`/api/check?${query.toString()}`, { signal, cache: "no-store" });
    const body = (await res.json()) as CheckResult | CheckFailure;
    if (body.ok) {
      return {
        page: {
          url,
          finalUrl: body.input.finalUrl,
          checkedAt,
          ok: true,
          status: body.fetch.status,
          title: body.fetch.title,
          error: null,
          wordCount: body.features.word_count,
          // The overall readiness score (ADR 0027); older servers without it fall back to the AI answers score.
          score: body.overall ? body.overall.value : body.score.value,
          ...(body.overall ? { scores: pageScores(body.overall) } : {}),
          kind: pageKind(url).kind,
          titleMatch: question ? body.features.title_question_match : null,
          metrics: {
            word_count: body.features.word_count,
            headings_per_1k: body.derived.headings_per_1k,
            paragraph_count: body.features.paragraph_count,
            list_count: body.features.list_count,
            link_count: body.features.link_count,
            image_count: body.features.image_count,
            definition: body.features.has_definition,
            comparison: body.features.has_comparison,
          },
          issues: body.issues.filter((i) => i.found).map((i) => ({ id: i.id, severity: i.severity, evidence: i.evidence })),
          failing: body.checklist.checks.items.filter((c) => c.status === "fail").map((c) => ({ id: c.id, note: c.note })),
          checklistLine: body.checklist.line,
          ...(body.a11y ? { a11y: summarizeA11y(body.a11y) } : {}),
        },
        links: body.links ?? [],
      };
    }
    return {
      page: {
        url,
        finalUrl: url,
        checkedAt,
        ok: false,
        status: body.error.status ?? null,
        title: "",
        error: body.error.code === "rate_limited" ? "rate limited" : body.error.message,
        wordCount: null,
        score: null,
        kind: pageKind(url).kind,
        titleMatch: null,
        metrics: null,
        issues: (body.issues ?? []).filter((i) => i.found).map((i) => ({ id: i.id, severity: i.severity, evidence: i.evidence })),
        failing: [],
        checklistLine: null,
      },
      links: [],
    };
  } catch (err) {
    if ((err as { name?: string }).name === "AbortError") throw err;
    return {
      page: { url, finalUrl: url, checkedAt, ok: false, status: null, title: "", error: "network error", wordCount: null, score: null, kind: pageKind(url).kind, titleMatch: null, metrics: null, issues: [], failing: [], checklistLine: null },
      links: [],
    };
  }
}

export interface CrawlOptions {
  host: string;
  industry: string;
  /** Asked only of the first page (the one the visitor typed). */
  /** Asked of every page: the title match feeds the "your question" section of the overview. */
  question: string;
  first: string | null;
  /** URLs to start from, in order; duplicates and already checked URLs are skipped. */
  queue: string[];
  /** URLs already checked (a resumed run). */
  done: string[];
  signal: AbortSignal;
  stopped: () => boolean;
  /** After every page: the result and the queue still to go. */
  onPage: (page: SitePageResult, queue: string[]) => void;
  limit?: number;
}

/** Runs the crawl until the queue is empty, the limit is reached, or `stopped()`. Resolves to why it ended. */
export async function crawlSite(o: CrawlOptions): Promise<"done" | "stopped" | "limit"> {
  const limit = o.limit ?? MAX_SITE_PAGES;
  // Identity is the normalized key (pageKey): scheme, www and a trailing slash never make a new page.
  const seen = new Set<string>(o.done.map(pageKey));
  const queue: string[] = [];
  const enqueue = (urls: string[]) => {
    for (const u of urls) {
      const key = pageKey(u);
      if (seen.has(key)) continue;
      seen.add(key);
      queue.push(u);
    }
  };
  enqueue(o.queue);
  let checked = o.done.length;
  let ended: "done" | "stopped" | "limit" = "done";
  let active = 0;

  await new Promise<void>((resolve) => {
    const pump = () => {
      if (o.stopped() || o.signal.aborted) ended = "stopped";
      else if (checked + active >= limit && queue.length > 0) ended = "limit";
      if (ended !== "done") {
        if (active === 0) resolve();
        return;
      }
      while (active < CONCURRENCY && queue.length > 0 && checked + active < limit) {
        const url = queue.shift() as string;
        active += 1;
        checkOne(url, o.industry, o.question, o.signal)
          .then(({ page, links }) => {
            active -= 1;
            checked += 1;
            enqueue(crawlCandidates(links, o.host));
            // A redirect to a page already checked (or queued) is the same page: report it once.
            const finalKey = pageKey(page.finalUrl);
            const duplicate = page.ok && finalKey !== pageKey(url) && seen.has(finalKey);
            if (!duplicate) {
              seen.add(finalKey);
              o.onPage(page, [...queue]);
            }
            pump();
          })
          .catch(() => {
            active -= 1;
            ended = "stopped";
            if (active === 0) resolve();
          });
      }
      if (active === 0 && queue.length === 0) resolve();
    };
    pump();
  });
  return ended;
}
