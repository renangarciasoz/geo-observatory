/**
 * POST /api/site  { domain }
 *
 * Site discovery (ADR 0015): finds the pages of a site from its sitemap(s)
 * or, failing that, from the home page's links, plus robots.txt and
 * llms.txt once for the host. It does NOT check the pages. The browser does
 * that page by page through /api/check, three at a time, so there is no
 * long server request, no page cap, and the visitor sees progress and can
 * stop. Same SSRF rules as every other fetch; nothing stored.
 */
import { NextResponse } from "next/server";
import { runBlockers, type Issue } from "@/lib/blockers";
import { fetchSiteFiles, type SiteFiles } from "@/lib/checkPage";
import type { CheckFailure, SiteDiscovery } from "@/lib/checkTypes";
import { blockerDoc } from "@/lib/pageDoc";
import { checkRateLimit, clientKey, SITE_BUCKET } from "@/lib/ratelimit";
import { FetchError, fetchPage, fetchText, isVideoHost, parseTargetUrl } from "@/lib/safeFetch";
import { extractLinks, MAX_CHILD_SITEMAPS, MAX_DISCOVERED, parseSitemap, selectPages } from "@/lib/site";
import { parseRobots } from "@/lib/robots";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const DISCOVERY_TIMEOUT_MS = 25_000;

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

interface Found {
  source: SiteDiscovery["source"];
  candidates: string[];
}

/** Sitemap URLs from robots.txt and /sitemap.xml, fetched in parallel, then the home page's links as a fallback. */
async function discover(home: URL, files: SiteFiles): Promise<Found> {
  const fromRobots = files.robots ? parseRobots(files.robots.text).sitemaps.slice(0, 3) : [];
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
          if (urls.length >= MAX_DISCOVERED) break;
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

/**
 * A defect on our side still answers with a 4xx and a plain message instead
 * of the framework's 500: crawlers slow down on 5xx and Search Console counts
 * it against the site (ADR 0026). Only the error's name is logged (ADR 0005).
 */
export async function POST(request: Request) {
  try {
    return await handle(request);
  } catch (err) {
    console.error("site discovery failed:", err instanceof Error ? err.name : typeof err);
    return fail("discovery_failed", "The discovery failed on our side. Try again in a moment.", 422);
  }
}

async function handle(request: Request) {
  const limit = checkRateLimit(`site:${clientKey(request.headers)}`, Date.now(), SITE_BUCKET);
  if (!limit.allowed) {
    return fail("rate_limited", "Too many site discoveries from your network. Try again in a few minutes.", 429, { "retry-after": String(limit.retryAfterSeconds) });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return fail("invalid_body", "Send JSON with a domain field.", 400);
  }
  const domainInput = typeof body.domain === "string" ? body.domain : "";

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
  const { pages, skipped } = selectPages(candidates, home.hostname, MAX_DISCOVERED);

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

  const result: SiteDiscovery = {
    ok: true,
    domain: home.hostname,
    source,
    found: candidates.length,
    pages,
    skipped,
    cap: MAX_DISCOVERED,
    robots,
    llmsTxt: files.llms ? files.llms.status >= 200 && files.llms.status < 300 && files.llms.text.trim().length > 0 : null,
    elapsedMs: Date.now() - started,
  };
  return NextResponse.json(result, { headers: { "cache-control": "no-store" } });
}
