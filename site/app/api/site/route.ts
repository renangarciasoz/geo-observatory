/**
 * POST /api/site  { domain, industry? }
 *
 * Site mode (ADR 0015): reads sitemap.xml (or the home page's links), checks
 * up to 25 same-site pages with 3 in flight, and returns issues grouped by
 * type. Same SSRF rules as every other fetch, a stricter rate limit, nothing
 * stored.
 *
 * Time budget: discovery (robots.txt, llms.txt, sitemap, home page) runs in
 * parallel under DISCOVERY_TIMEOUT_MS; page checks stop starting at
 * SITE_TIMEOUT_MS; and the response always goes out by RESPONSE_DEADLINE_MS
 * with whatever finished, flagged as timed out. Vercel's maxDuration is 60 s.
 */
import { NextResponse } from "next/server";
import { isIndustry } from "@/lib/benchmarks";
import { runBlockers, type Issue } from "@/lib/blockers";
import { checkUrl, fetchSiteFiles, PageCheckError, type SiteFiles } from "@/lib/checkPage";
import type { CheckFailure, SitePageResult, SiteResult } from "@/lib/checkTypes";
import { blockerDoc } from "@/lib/pageDoc";
import { checkRateLimit, clientKey, SITE_BUCKET } from "@/lib/ratelimit";
import { FetchError, fetchPage, fetchText, isVideoHost, parseTargetUrl } from "@/lib/safeFetch";
import { CONCURRENCY, extractLinks, MAX_CHILD_SITEMAPS, MAX_PAGES, parseSitemap, runPool, selectPages, SITE_TIMEOUT_MS } from "@/lib/site";
import { parseRobots } from "@/lib/robots";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const DISCOVERY_TIMEOUT_MS = 20_000;
const RESPONSE_DEADLINE_MS = 52_000;

function fail(code: string, message: string, httpStatus: number, headers: Record<string, string> = {}) {
  const body: CheckFailure = { ok: false, error: { code, message } };
  return NextResponse.json(body, { status: httpStatus, headers: { "cache-control": "no-store", ...headers } });
}

function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(fallback), ms);
    promise.then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      () => {
        clearTimeout(timer);
        resolve(fallback);
      },
    );
  });
}

interface Discovery {
  source: SiteResult["discovered"]["source"];
  candidates: string[];
}

/** Sitemap URLs from robots.txt and /sitemap.xml, fetched in parallel, then the home page's links as a fallback. */
async function discover(home: URL, files: SiteFiles): Promise<Discovery> {
  const fromRobots = files.robots ? parseRobots(files.robots.text).sitemaps.slice(0, 2) : [];
  const sitemapUrls = Array.from(new Set([new URL("/sitemap.xml", home).toString(), ...fromRobots]));
  const [sitemapResults, homeResult] = await Promise.all([
    Promise.allSettled(
      sitemapUrls.map(async (sm) => {
        const res = await fetchText(parseTargetUrl(sm));
        if (res.status < 200 || res.status >= 300 || !res.text.includes("<")) return [] as string[];
        const parsed = parseSitemap(res.text);
        const urls = [...parsed.urls];
        const children = await Promise.allSettled(parsed.sitemaps.slice(0, MAX_CHILD_SITEMAPS).map((c) => fetchText(parseTargetUrl(c))));
        for (const child of children) {
          if (child.status === "fulfilled" && child.value.status >= 200 && child.value.status < 300) urls.push(...parseSitemap(child.value.text).urls);
        }
        return urls;
      }),
    ),
    fetchPage(home).then(
      (page) => ({ ok: true as const, page }),
      () => ({ ok: false as const }),
    ),
  ]);
  const fromSitemaps = sitemapResults.flatMap((r) => (r.status === "fulfilled" ? r.value : []));
  if (fromSitemaps.length) return { source: "sitemap", candidates: fromSitemaps };
  if (homeResult.ok) return { source: "links", candidates: [homeResult.page.finalUrl, ...extractLinks(homeResult.page.html, homeResult.page.finalUrl)] };
  return { source: "none", candidates: [] };
}

export async function POST(request: Request) {
  const limit = checkRateLimit(`site:${clientKey(request.headers)}`, Date.now(), SITE_BUCKET);
  if (!limit.allowed) {
    return fail("rate_limited", "Two site checks per 10 minutes per network. Try again later.", 429, { "retry-after": String(limit.retryAfterSeconds) });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return fail("invalid_body", "Send JSON with a domain field.", 400);
  }
  const domainInput = typeof body.domain === "string" ? body.domain : "";
  const industry = typeof body.industry === "string" && isIndustry(body.industry) ? body.industry : "all";

  let home: URL;
  try {
    home = parseTargetUrl(domainInput);
    home = new URL("/", home);
  } catch (err) {
    return fail((err as FetchError).code, (err as FetchError).message, 400);
  }
  if (isVideoHost(home.hostname)) return fail("video", "We can't measure video sites.", 422);

  const started = Date.now();
  const files = await withTimeout(fetchSiteFiles(home), DISCOVERY_TIMEOUT_MS, { robots: null, llms: null });
  const { source, candidates } = await withTimeout(discover(home, files), DISCOVERY_TIMEOUT_MS, { source: "none", candidates: [] });
  const { pages, skipped } = selectPages(candidates, home.hostname);

  // Results land here as they finish, so a deadline response can carry what is done.
  const finished: SitePageResult[] = [];
  const worker = async (url: string): Promise<SitePageResult> => {
    let row: SitePageResult;
    try {
      const result = await checkUrl(parseTargetUrl(url), { question: "", industry, fresh: false, siteFiles: files });
      row = {
        url,
        ok: true,
        status: result.fetch.status,
        title: result.fetch.title,
        error: null,
        wordCount: result.features.word_count,
        issues: result.issues.filter((i) => i.found).map((i) => i.id),
        failing: result.checklist.checks.items.filter((c) => c.status === "fail").map((c) => c.id),
        checklistLine: result.checklist.line,
      };
    } catch (err) {
      const fe = err instanceof PageCheckError ? err.fetchError : (err as FetchError);
      const issues = err instanceof PageCheckError ? err.issues : [];
      row = {
        url,
        ok: false,
        status: fe.status ?? null,
        title: "",
        error: fe.code ?? "unknown",
        wordCount: null,
        issues: issues.filter((i) => i.found).map((i) => i.id),
        failing: [],
        checklistLine: null,
      };
    }
    finished.push(row);
    return row;
  };

  const pool = runPool(pages, CONCURRENCY, started + SITE_TIMEOUT_MS, worker);
  const remaining = Math.max(1_000, RESPONSE_DEADLINE_MS - (Date.now() - started));
  const outcome = await withTimeout(
    pool.then((r) => ({ timedOut: r.skipped.length > 0, skippedCount: r.skipped.length })),
    remaining,
    { timedOut: true, skippedCount: pages.length - finished.length },
  );
  const results = [...finished].sort((a, b) => pages.indexOf(a.url) - pages.indexOf(b.url));

  const byIssue: Record<string, string[]> = {};
  const byCheck: Record<string, string[]> = {};
  for (const r of results) {
    for (const id of r.issues) (byIssue[id] ??= []).push(r.url);
    for (const id of r.failing) (byCheck[id] ??= []).push(r.url);
  }

  // The robots.txt verdict for the site root, so a site-wide block shows once.
  let robots: Issue | null = null;
  if (files.robots) {
    robots =
      runBlockers({
        url: home.toString(),
        finalUrl: home.toString(),
        status: 200,
        hops: [],
        xRobotsTag: null,
        html: "",
        doc: blockerDoc("<html><head><title>x</title></head><body><h1>x</h1></body></html>"),
        robots: { status: files.robots.status, text: files.robots.text },
      }).find((i) => i.id === "robots_ai") ?? null;
  }

  const result: SiteResult = {
    ok: true,
    domain: home.hostname,
    checkedAt: new Date().toISOString(),
    elapsedMs: Date.now() - started,
    discovered: { source, found: candidates.length, checked: results.length, skipped: skipped + outcome.skippedCount, cap: MAX_PAGES },
    pages: results,
    byIssue,
    byCheck,
    robots,
    timedOut: outcome.timedOut,
  };
  return NextResponse.json(result, { headers: { "cache-control": "no-store" } });
}
