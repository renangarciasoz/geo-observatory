"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Callout, IssueCard } from "@/components/cards";
import { Composer, DRAFT_KEY } from "@/components/Composer";
import type { CheckFailure, CheckResult } from "@/lib/checkTypes";
import { consumePending, markPending } from "@/lib/pending";
import type { Issue } from "@/lib/blockers";
import { ResultsView } from "./ResultsView";

/**
 * A finished request, tagged with the query it answered so a new query shows
 * the loading view. `started` is true when the visitor started this check
 * (composer or Re-check), false on a reload or a shared link; only started
 * checks are recorded in the history.
 */
type Settled =
  | { key: string; kind: "error"; error: CheckFailure["error"]; issues: Issue[] }
  | { key: string; kind: "done"; result: CheckResult; started: boolean };

const ERROR_HELP: Record<string, { title: string; body: string; href?: string }> = {
  invalid_url: { title: "That doesn't look like a web address.", body: "Paste a full link like https://example.com/page." },
  unsupported_scheme: { title: "Only http and https links can be checked.", body: "" },
  blocked_address: { title: "We can only check public web pages.", body: "Local, private and internal addresses are off limits." },
  blocked_port: { title: "We can only check pages on the standard web ports.", body: "" },
  video: { title: "We can't measure video.", body: "The dataset's influence score is text-based, and video pages were dropped from the analysis.", href: "/methodology#limitations" },
  blocked_page: {
    title: "This site blocked our crawler.",
    body: "About a quarter of the cited pages in the dataset did the same, so this alone doesn't mean AI engines can't read it. It does mean we can't measure it.",
    href: "/methodology#limitations",
  },
  http_error: { title: "The page returned an error.", body: "Check that the link opens in your browser." },
  check_failed: { title: "The check failed on our side.", body: "Nothing is wrong with the page. Try again in a moment." },
  not_html: { title: "We only measure HTML pages.", body: "PDFs, images and feeds have no page structure to compare." },
  timeout: { title: "The page didn't answer in time.", body: "We wait 10 seconds. Try again, slow sites sometimes make it on the second try." },
  dns: { title: "We couldn't find that site.", body: "Check the address for typos." },
  connection: { title: "The site refused or dropped the connection.", body: "Try again in a moment." },
  tls: { title: "The site's HTTPS certificate failed to verify.", body: "We don't skip certificate checks." },
  too_many_redirects: { title: "Too many redirects.", body: "The link bounced more than three times. Try the final URL instead." },
  rate_limited: { title: "Too many checks from your network.", body: "Try again in a minute." },
  too_large: { title: "That draft is too big.", body: "Drafts are limited to 3 MB." },
  no_draft: { title: "No draft to check.", body: "Paste your text or HTML on the home page and submit it again." },
  unknown: { title: "We couldn't fetch this page.", body: "Try again. If it keeps failing, the site may be blocking crawlers in a way we don't detect." },
};

interface StoredDraft {
  draft: string;
  title: string;
  question: string;
  industry: string;
}

function readDraft(): StoredDraft | null {
  try {
    const raw = sessionStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredDraft>;
    if (typeof parsed.draft !== "string") return null;
    return { draft: parsed.draft, title: parsed.title ?? "", question: parsed.question ?? "", industry: parsed.industry ?? "all" };
  } catch {
    return null;
  }
}

export function CheckClient() {
  const params = useSearchParams();
  const url = params.get("url") ?? "";
  const question = params.get("q") ?? "";
  const industry = params.get("industry") ?? "all";
  const isDraft = params.get("draft") === "1";
  const key = isDraft ? "draft" : new URLSearchParams({ url, question, industry }).toString();
  const [settled, setSettled] = useState<Settled | null>(null);
  const [run, setRun] = useState(0);
  const [fresh, setFresh] = useState(false);

  const recheck = useCallback(() => {
    markPending(key);
    setFresh(true);
    setSettled(null);
    setRun((n) => n + 1);
  }, [key]);

  useEffect(() => {
    if (!url && !isDraft) return;
    const controller = new AbortController();
    const runKey = `${key}#${run}`;
    const request = isDraft
      ? (() => {
          const stored = readDraft();
          if (!stored) {
            return Promise.resolve(new Response(JSON.stringify({ ok: false, error: { code: "no_draft", message: "No draft." } }), { status: 400 }));
          }
          return fetch("/api/check", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(stored),
            signal: controller.signal,
            cache: "no-store",
          });
        })()
      : fetch(`/api/check?${key}${fresh ? "&fresh=1" : ""}`, { signal: controller.signal, cache: "no-store" });

    request
      .then(async (res) => {
        const body = (await res.json()) as CheckResult | CheckFailure;
        if (body.ok) setSettled({ key: runKey, kind: "done", result: body, started: isDraft || consumePending(key) });
        else setSettled({ key: runKey, kind: "error", error: body.error, issues: body.issues ?? [] });
      })
      .catch((err: unknown) => {
        if ((err as { name?: string }).name === "AbortError") return;
        setSettled({ key: runKey, kind: "error", error: { code: "unknown", message: "Network error." }, issues: [] });
      });
    return () => controller.abort();
  }, [url, key, run, isDraft, fresh]);

  const runKey = `${key}#${run}`;
  const state = !url && !isDraft ? { kind: "idle" as const } : settled && settled.key === runKey ? settled : { kind: "loading" as const };

  if (state.kind === "idle") {
    return (
      <div className="mx-auto max-w-[720px]">
        <h1 className="text-2xl font-semibold tracking-tight">Check a page</h1>
        <div className="mt-6">
          <Composer allowDraft autoFocus />
        </div>
      </div>
    );
  }

  if (state.kind === "loading") {
    return <LoadingView url={isDraft ? "your draft" : displayUrl(url)} />;
  }

  if (state.kind === "error") {
    const help = ERROR_HELP[state.error.code] ?? ERROR_HELP.unknown;
    return (
      <div className="mx-auto max-w-[720px]">
        <BackLink />
        <h1 className="mt-4 text-2xl font-semibold tracking-tight">{help.title}</h1>
        <p className="mt-2 text-muted">
          {help.body}
          {state.error.status ? ` (HTTP ${state.error.status})` : ""}
        </p>
        {help.href && (
          <p className="mt-2 text-sm">
            <Link href={help.href} className="text-accent underline underline-offset-2">
              Why some pages can&apos;t be measured
            </Link>
          </p>
        )}
        {state.issues.length > 0 && (
          <ul className="mt-6 space-y-3">
            {state.issues
              .filter((i) => i.found)
              .map((i) => (
                <li key={i.id}>
                  <IssueCard issue={i} status={null} />
                </li>
              ))}
          </ul>
        )}
        <div className="mt-6">
          <Composer initialUrl={url} initialQuestion={question} initialIndustry={industry} allowDraft />
        </div>
      </div>
    );
  }

  return <ResultsView result={state.result} started={state.started} onRecheck={recheck} />;
}

function BackLink() {
  return (
    <Link href="/" className="text-sm text-muted hover:text-text">
      &larr; Check another page
    </Link>
  );
}

function LoadingView({ url }: { url: string }) {
  return (
    <div className="mx-auto max-w-[720px]">
      <BackLink />
      <h1 className="mt-4 break-all text-xl font-semibold tracking-tight">Checking {url}&hellip;</h1>
      <p className="mt-2 text-sm text-muted" aria-live="polite">
        Fetching, measuring, comparing. Up to 12 seconds on slow sites.
      </p>
      <div className="mt-8 grid gap-4 sm:grid-cols-2" aria-hidden="true">
        <div className="skeleton h-28" />
        <div className="skeleton h-28" />
        <div className="skeleton h-64 sm:col-span-2" />
        <div className="skeleton h-40 sm:col-span-2" />
      </div>
      <div className="mt-6">
        <Callout variant="neutral">While you wait: pages under 100 words were barely used by any platform. Length is the strongest signal in the data.</Callout>
      </div>
    </div>
  );
}

export function displayUrl(url: string): string {
  try {
    const u = new URL(url);
    const path = u.pathname === "/" ? "" : u.pathname;
    return `${u.hostname}${path}`.replace(/\/$/, "");
  } catch {
    return url;
  }
}
