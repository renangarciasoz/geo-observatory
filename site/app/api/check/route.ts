/**
 * GET  /api/check?url=...&question=...&industry=...&fresh=1
 * POST /api/check  { url, question?, industry?, fresh? }
 * POST /api/check  { draft, title?, question?, industry? }   (pasted HTML or text)
 *
 * Fetches the page (or takes the pasted draft), measures it the way the
 * dataset was measured, compares it with the benchmarks, and returns metrics.
 * The page body lives only inside this request. Nothing about it is logged
 * or stored (ADR 0005, 0010). History lives in the visitor's browser (ADR 0013).
 */
import { NextResponse } from "next/server";
import { compare } from "@/lib/compare";
import { isIndustry } from "@/lib/benchmarks";
import type { CheckFailure, CheckResult, CheckWarning } from "@/lib/checkTypes";
import { draftToDocument, MAX_DRAFT_CHARS } from "@/lib/draft";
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
const MAX_TITLE = 300;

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

interface Inputs {
  url: string;
  draft: string;
  title: string;
  question: string;
  industry: string;
  fresh: boolean;
}

function cleanText(value: string, max: number): string {
  return value.replace(/\s+/g, " ").trim().slice(0, max);
}

async function handle(raw: Inputs, headers: Headers) {
  const limit = checkRateLimit(clientKey(headers));
  if (!limit.allowed) {
    return fail("rate_limited", "Too many checks from your network. Try again in a minute.", 429, undefined, {
      "retry-after": String(limit.retryAfterSeconds),
    });
  }

  const question = cleanText(raw.question, MAX_QUESTION);
  const industry = isIndustry(raw.industry) ? raw.industry : "all";
  const warnings: CheckWarning[] = [];

  let html: string;
  let finalUrl = "";
  let targetUrl = "";
  let fetchInfo = { status: 0, elapsedMs: 0, bytes: 0, redirects: 0 };
  let mode: CheckResult["mode"] = "url";

  if (raw.draft) {
    mode = "draft";
    if (raw.draft.length > MAX_DRAFT_CHARS) return fail("too_large", "Drafts are limited to 3 MB.", 413);
    html = draftToDocument(raw.draft, cleanText(raw.title, MAX_TITLE) || "Draft");
    fetchInfo = { status: 0, elapsedMs: 0, bytes: Buffer.byteLength(raw.draft, "utf8"), redirects: 0 };
    warnings.push({ code: "draft", message: "This is a pasted draft. Published pages can differ once templates, navigation and scripts are added." });
  } else {
    let target: URL;
    try {
      target = parseTargetUrl(raw.url);
    } catch (err) {
      return fetchErrorResponse(err as FetchError);
    }
    if (isVideoHost(target.hostname)) {
      return fail("video", "We can't measure video. The dataset's influence score is text-based, and video pages were dropped from the analysis.", 422);
    }
    targetUrl = target.toString();
    let page;
    try {
      page = await fetchPage(target, { fresh: raw.fresh });
    } catch (err) {
      return fetchErrorResponse(err as FetchError);
    }
    if (looksLikeChallenge(page.html)) {
      return fail("blocked_page", "This site blocked our crawler.", 422, page.status);
    }
    html = page.html;
    finalUrl = page.finalUrl;
    fetchInfo = { status: page.status, elapsedMs: page.elapsedMs, bytes: page.bytes, redirects: page.redirects };
    if (page.truncated) warnings.push({ code: "truncated", message: "This page is over 3 MB. We measured the first 3 MB only." });
    if (page.redirects > 0) {
      warnings.push({ code: "redirected", message: `The link redirected ${page.redirects} time${page.redirects > 1 ? "s" : ""}. We measured the final page.` });
    }
  }

  const extracted = extractPage(html, finalUrl || "draft://local", question);
  const derived = deriveFeatures(extracted.features);
  const comparison = compare(extracted.features, derived, industry, question.length > 0);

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
  if (!extracted.usedReadability && mode === "url") {
    warnings.push({ code: "no_article", message: "We couldn't find a main content block, so the whole page was measured." });
  }

  const result: CheckResult = {
    ok: true,
    mode,
    input: { url: targetUrl, finalUrl, question, industry },
    fetch: { ...fetchInfo, title: extracted.title, fresh: raw.fresh },
    warnings,
    features: extracted.features,
    derived,
    signals: extracted.signals,
    comparison,
    cannotMeasure: CANNOT_MEASURE,
  };
  return NextResponse.json(result, { headers: { "cache-control": "no-store" } });
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  return handle(
    {
      url: params.get("url") ?? "",
      draft: "",
      title: "",
      question: params.get("question") ?? params.get("q") ?? "",
      industry: params.get("industry") ?? "all",
      fresh: params.get("fresh") === "1",
    },
    request.headers,
  );
}

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return fail("invalid_body", "Send JSON with a url or draft field.", 400);
  }
  const str = (key: string) => (typeof body[key] === "string" ? (body[key] as string) : "");
  return handle(
    {
      url: str("url"),
      draft: str("draft"),
      title: str("title"),
      question: str("question"),
      industry: str("industry") || "all",
      fresh: body.fresh === true || body.fresh === "1",
    },
    request.headers,
  );
}
