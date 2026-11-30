/**
 * GET  /api/check?url=...&question=...&industry=...&fresh=1
 * POST /api/check  { url, question?, industry?, fresh? }
 * POST /api/check  { draft, title?, question?, industry? }   (pasted HTML or text)
 *
 * Fetches the page (or takes the pasted draft), runs the blocker rules,
 * measures it the way the dataset was measured, compares it with the
 * benchmarks, and returns JSON. The page body lives only inside this request.
 * Nothing about it is logged or stored (ADR 0005, 0010). History lives in the
 * visitor's browser (ADR 0013).
 */
import { NextResponse } from "next/server";
import { isIndustry } from "@/lib/benchmarks";
import { checkDraft, checkUrl, PageCheckError } from "@/lib/checkPage";
import type { CheckFailure } from "@/lib/checkTypes";
import { MAX_DRAFT_CHARS } from "@/lib/draft";
import { checkRateLimit, clientKey, SITE_PAGE_BUCKET } from "@/lib/ratelimit";
import { FetchError, isVideoHost, parseTargetUrl } from "@/lib/safeFetch";
import type { Issue } from "@/lib/blockers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_QUESTION = 300;
const MAX_TITLE = 300;

function fail(code: string, message: string, httpStatus: number, status?: number, extra: { headers?: Record<string, string>; issues?: Issue[] } = {}) {
  const body: CheckFailure = { ok: false, error: { code, message, status }, ...(extra.issues?.length ? { issues: extra.issues } : {}) };
  return NextResponse.json(body, { status: httpStatus, headers: { "cache-control": "no-store", ...extra.headers } });
}

function fetchErrorResponse(err: FetchError, issues: Issue[] = []) {
  switch (err.code) {
    case "invalid_url":
    case "unsupported_scheme":
    case "blocked_address":
    case "blocked_port":
      return fail(err.code, err.message, 400);
    case "http_error":
      if (err.status === 401 || err.status === 403 || err.status === 429) {
        return fail("blocked_page", "This site blocked our crawler.", 422, err.status, { issues });
      }
      return fail("http_error", err.message, 422, err.status, { issues });
    case "unknown":
      // The target could not be reached. Not a fault of this server, so never a
      // 5xx: crawlers slow down on 5xx and Search Console counts it against the
      // site (ADR 0026, docs/search-console.md).
      return fail(err.code, err.message, 422);
    default:
      return fail(err.code, err.message, 422, err.status);
  }
}

/**
 * Anything thrown that is not a FetchError is a defect on our side. It still
 * answers with a 4xx and a plain message: the alternative is a 500 from the
 * framework, which crawlers and Search Console treat as the site being down.
 * Only the error's name is logged, never the URL or the page (ADR 0005).
 */
function unexpectedErrorResponse(err: unknown) {
  if (err instanceof FetchError) return fetchErrorResponse(err);
  console.error("check failed:", err instanceof Error ? err.name : typeof err);
  return fail("check_failed", "The check failed on our side. Try again in a moment.", 422);
}

interface Inputs {
  url: string;
  draft: string;
  title: string;
  question: string;
  industry: string;
  fresh: boolean;
  /** Part of a browser-driven site run: a larger rate bucket, same checks. */
  site: boolean;
  /** A draft that is a DOM saved after JavaScript (the command line tool's rendered mode): results are labelled so. */
  rendered: boolean;
}

function cleanText(value: string, max: number): string {
  return value.replace(/\s+/g, " ").trim().slice(0, max);
}

async function handle(raw: Inputs, headers: Headers) {
  const key = clientKey(headers);
  const limit = raw.site ? checkRateLimit(`sitepage:${key}`, Date.now(), SITE_PAGE_BUCKET) : checkRateLimit(key);
  if (!limit.allowed) {
    return fail("rate_limited", raw.site ? "Site run limit reached for your network. Try again in a few minutes." : "Too many checks from your network. Try again in a minute.", 429, undefined, {
      headers: { "retry-after": String(limit.retryAfterSeconds) },
    });
  }

  const question = cleanText(raw.question, MAX_QUESTION);
  const industry = isIndustry(raw.industry) ? raw.industry : "all";

  if (raw.draft) {
    if (raw.draft.length > MAX_DRAFT_CHARS) return fail("too_large", "Drafts are limited to 3 MB.", 413);
    const result = checkDraft(raw.draft, cleanText(raw.title, MAX_TITLE), question, industry, { basis: raw.rendered ? "rendered-html" : "html" });
    return NextResponse.json(result, { headers: { "cache-control": "no-store" } });
  }

  let target: URL;
  try {
    target = parseTargetUrl(raw.url);
  } catch (err) {
    return fetchErrorResponse(err as FetchError);
  }
  if (isVideoHost(target.hostname)) {
    return fail("video", "We can't measure video. The dataset's influence score is text-based, and video pages were dropped from the analysis.", 422);
  }
  try {
    const result = await checkUrl(target, { question, industry, fresh: raw.fresh, withLinks: raw.site });
    return NextResponse.json(result, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    if (err instanceof PageCheckError) return fetchErrorResponse(err.fetchError, err.issues);
    return unexpectedErrorResponse(err);
  }
}

async function safely(run: () => Promise<Response>): Promise<Response> {
  try {
    return await run();
  } catch (err) {
    return unexpectedErrorResponse(err);
  }
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  return safely(() =>
    handle(
      {
        url: params.get("url") ?? "",
        draft: "",
        title: "",
        question: params.get("question") ?? params.get("q") ?? "",
        industry: params.get("industry") ?? "all",
        fresh: params.get("fresh") === "1",
        site: params.get("site") === "1",
        rendered: false,
      },
      request.headers,
    ),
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
  return safely(() =>
    handle(
      {
        url: str("url"),
        draft: str("draft"),
        title: str("title"),
        question: str("question"),
        industry: str("industry") || "all",
        fresh: body.fresh === true || body.fresh === "1",
        site: body.site === true || body.site === "1",
        rendered: body.rendered === true,
      },
      request.headers,
    ),
  );
}
