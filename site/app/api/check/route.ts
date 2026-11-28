/**
 * GET /api/check?url=...&question=...&industry=...
 * POST /api/check  { url, question?, industry? }
 *
 * Fetches the page, measures it the way the dataset was measured, compares it
 * with the benchmarks, and returns metrics. The page body lives only inside
 * this request. Nothing about it is logged or stored (ADR 0005, 0010).
 */
import { NextResponse } from "next/server";
import { compare } from "@/lib/compare";
import { isIndustry } from "@/lib/benchmarks";
import type { CheckFailure, CheckResult, CheckWarning } from "@/lib/checkTypes";
import { extractPage } from "@/lib/extract";
import { deriveFeatures } from "@/lib/features";
import { checkRateLimit, clientKey } from "@/lib/ratelimit";
import { FetchError, fetchPage, isVideoHost, looksLikeChallenge, parseTargetUrl } from "@/lib/safeFetch";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CANNOT_MEASURE = [
  "Domain Rating or backlinks. There is no free API for it, and the data says it doesn't raise influence anyway.",
  "The actual AI answer, so there is no influence score for your page. We compare features, not outcomes.",
  "Video, images, and anything JavaScript renders after load. The dataset's score is text-based.",
];

const MAX_QUESTION = 300;

function fail(code: string, message: string, httpStatus: number, status?: number, extraHeaders?: Record<string, string>) {
  const body: CheckFailure = { ok: false, error: { code, message, status } };
  return NextResponse.json(body, { status: httpStatus, headers: { "cache-control": "no-store", ...extraHeaders } });
}

function fetchErrorResponse(err: FetchError) {
  switch (err.code) {
    case "invalid_url":
    case "unsupported_scheme":
    case "blocked_address":
    case "blocked_port":
      return fail(err.code, err.message, 400);
    case "http_error":
      if (err.status === 401 || err.status === 403 || err.status === 429) {
        return fail("blocked_page", "This site blocked our crawler.", 422, err.status);
      }
      return fail("http_error", err.message, 422, err.status);
    case "unknown":
      return fail(err.code, err.message, 502);
    default:
      return fail(err.code, err.message, 422, err.status);
  }
}

async function handle(urlInput: string, questionInput: string, industryInput: string, headers: Headers) {
  const limit = checkRateLimit(clientKey(headers));
  if (!limit.allowed) {
    return fail("rate_limited", "Too many checks from your network. Try again in a minute.", 429, undefined, {
      "retry-after": String(limit.retryAfterSeconds),
    });
  }

  const question = questionInput.replace(/\s+/g, " ").trim().slice(0, MAX_QUESTION);
  const industry = isIndustry(industryInput) ? industryInput : "all";

  let target: URL;
  try {
    target = parseTargetUrl(urlInput);
  } catch (err) {
    return fetchErrorResponse(err as FetchError);
  }
  if (isVideoHost(target.hostname)) {
    return fail("video", "We can't measure video. The dataset's influence score is text-based, and video pages were dropped from the analysis.", 422);
  }

  let page;
  try {
    page = await fetchPage(target);
  } catch (err) {
    return fetchErrorResponse(err as FetchError);
  }

  if (looksLikeChallenge(page.html)) {
    return fail("blocked_page", "This site blocked our crawler.", 422, page.status);
  }

  const extracted = extractPage(page.html, page.finalUrl, question);
  const derived = deriveFeatures(extracted.features);
  const comparison = compare(extracted.features, derived, industry, question.length > 0);

  const warnings: CheckWarning[] = [];
  if (page.truncated) warnings.push({ code: "truncated", message: "This page is over 3 MB. We measured the first 3 MB only." });
  if (extracted.looksJsRendered) {
    warnings.push({ code: "js_rendered", message: "Most of this page is rendered by JavaScript. We measured what a plain crawler sees, which is close to what the dataset saw." });
  }
  if (extracted.features.word_count < 100) {
    warnings.push({ code: "short", message: "Under 100 words. Some metrics, like headings per 1,000 words, aren't computed for pages this short." });
  }
  if (extracted.features.language === "zh") {
    warnings.push({ code: "language", message: "This page is mostly Chinese. The dataset is English only, so the comparison is weaker and the format checks may miss." });
  }
  if (!extracted.title && question) warnings.push({ code: "no_title", message: "No title found on the page, so title match can't be measured." });
  if (comparison.group.fallback) {
    warnings.push({ code: "fallback_group", message: `Too few top sources in ${industry} at this length, so the comparison uses all industries.` });
  }
  if (!extracted.usedReadability) warnings.push({ code: "no_article", message: "We couldn't find a main content block, so the whole page was measured." });
  if (page.redirects > 0) warnings.push({ code: "redirected", message: `The link redirected ${page.redirects} time${page.redirects > 1 ? "s" : ""}. We measured the final page.` });

  const result: CheckResult = {
    ok: true,
    input: { url: target.toString(), finalUrl: page.finalUrl, question, industry },
    fetch: { status: page.status, elapsedMs: page.elapsedMs, bytes: page.bytes, redirects: page.redirects, title: extracted.title },
    warnings,
    features: extracted.features,
    derived,
    comparison,
    cannotMeasure: CANNOT_MEASURE,
  };
  return NextResponse.json(result, { headers: { "cache-control": "no-store" } });
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  return handle(params.get("url") ?? "", params.get("question") ?? params.get("q") ?? "", params.get("industry") ?? "all", request.headers);
}

export async function POST(request: Request) {
  let body: { url?: unknown; question?: unknown; industry?: unknown };
  try {
    body = (await request.json()) as { url?: unknown; question?: unknown; industry?: unknown };
  } catch {
    return fail("invalid_body", "Send JSON with a url field.", 400);
  }
  return handle(
    typeof body.url === "string" ? body.url : "",
    typeof body.question === "string" ? body.question : "",
    typeof body.industry === "string" ? body.industry : "all",
    request.headers,
  );
}
