"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useId, useState, type FormEvent } from "react";
import { INDUSTRY_LABELS } from "@/components/Composer";
import { IssueCard } from "@/components/results/IssueCardLite";
import { Callout, Card, Tag } from "@/components/ui";
import { BLOCKER_RULES } from "@/lib/blockers";
import type { CheckFailure, SiteResult } from "@/lib/checkTypes";
import { FORMAT_LABELS } from "@/lib/effects";
import { INDUSTRIES } from "@/lib/industries";

const CHECK_LABELS: Record<string, string> = { length: "Page length", ...FORMAT_LABELS };

type State = { kind: "idle" } | { kind: "loading" } | { kind: "error"; error: CheckFailure["error"] } | { kind: "done"; result: SiteResult };

export function SiteClient() {
  const params = useSearchParams();
  const router = useRouter();
  const id = useId();
  const initialDomain = params.get("domain") ?? "";
  const initialIndustry = params.get("industry") ?? "all";
  const [domain, setDomain] = useState(initialDomain);
  const [industry, setIndustry] = useState(initialIndustry);
  const [state, setState] = useState<State>({ kind: "idle" });
  const [ran, setRan] = useState("");

  useEffect(() => {
    if (!initialDomain || ran === `${initialDomain}|${initialIndustry}`) return;
    setRan(`${initialDomain}|${initialIndustry}`);
    const controller = new AbortController();
    // The server answers within about 55 s even when the site is slow; past
    // 75 s something else is wrong, so stop waiting and say so.
    const giveUp = setTimeout(() => controller.abort(new Error("timeout")), 75_000);
    setState({ kind: "loading" });
    fetch("/api/site", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ domain: initialDomain, industry: initialIndustry }),
      signal: controller.signal,
      cache: "no-store",
    })
      .then(async (res) => {
        const body = (await res.json()) as SiteResult | CheckFailure;
        if (body.ok) setState({ kind: "done", result: body });
        else setState({ kind: "error", error: body.error });
      })
      .catch((err: unknown) => {
        if (controller.signal.reason instanceof Error && controller.signal.reason.message === "timeout") {
          setState({ kind: "error", error: { code: "timeout", message: "The site check took more than 75 seconds and was stopped. Try again, or check single pages." } });
          return;
        }
        if ((err as { name?: string }).name === "AbortError") return;
        setState({ kind: "error", error: { code: "unknown", message: "Network error." } });
      })
      .finally(() => clearTimeout(giveUp));
    return () => {
      clearTimeout(giveUp);
      controller.abort();
    };
  }, [initialDomain, initialIndustry, ran]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = domain.trim();
    if (!trimmed) return;
    const q = new URLSearchParams({ domain: trimmed });
    if (industry !== "all") q.set("industry", industry);
    setRan("");
    router.push(`/site?${q.toString()}`);
  };

  return (
    <div className="mx-auto max-w-[860px]">
      <h1 className="text-3xl leading-tight sm:text-4xl">Check a whole site</h1>
      <p className="mt-3 max-w-[60ch] text-lg text-muted">Up to 25 pages from the sitemap, issues grouped by type. Nothing stored.</p>

      <form onSubmit={submit} className="mt-6 rounded-[var(--radius-composer)] border border-border bg-surface p-3 shadow-[var(--shadow)] sm:p-4">
        <label htmlFor={`${id}-domain`} className="sr-only">
          Domain
        </label>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <input
            id={`${id}-domain`}
            type="text"
            inputMode="url"
            spellCheck={false}
            placeholder="example.com"
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
            className="min-w-0 flex-1 rounded-xl bg-transparent px-3 py-2.5 text-base outline-none placeholder:text-muted"
          />
          <select value={industry} onChange={(e) => setIndustry(e.target.value)} aria-label="Industry" className="rounded-xl border border-border bg-bg px-3 py-2 text-sm outline-none">
            <option value="all">{INDUSTRY_LABELS.all}</option>
            {INDUSTRIES.map((i) => (
              <option key={i} value={i}>
                {INDUSTRY_LABELS[i]}
              </option>
            ))}
          </select>
          <button type="submit" className="inline-flex items-center justify-center rounded-xl bg-accent px-5 py-2.5 text-sm font-medium text-on-accent hover:opacity-90">
            Check site
          </button>
        </div>
      </form>

      {state.kind === "loading" && (
        <div className="mt-8" aria-live="polite">
          <p className="text-sm text-muted">Checking up to 25 pages, 3 at a time. Up to a minute.</p>
          <div className="mt-4 grid gap-3" aria-hidden="true">
            <div className="skeleton h-20" />
            <div className="skeleton h-40" />
            <div className="skeleton h-64" />
          </div>
        </div>
      )}

      {state.kind === "error" && (
        <div className="mt-8">
          <Callout tone="warn" title="Couldn't check this site">
            {state.error.message}
          </Callout>
        </div>
      )}

      {state.kind === "done" && <SiteResults result={state.result} />}
    </div>
  );
}

function SiteResults({ result }: { result: SiteResult }) {
  const issueGroups = BLOCKER_RULES.map((r) => ({ rule: r, urls: result.byIssue[r.id] ?? [] })).filter((g) => g.urls.length > 0);
  const checkGroups = Object.entries(result.byCheck).sort((a, b) => b[1].length - a[1].length);
  const failed = result.pages.filter((p) => !p.ok);
  return (
    <div className="mt-10 space-y-10" data-site-results>
      <header className="rise">
        <h2 className="text-2xl">{result.domain}</h2>
        <p className="mt-2 inline-flex flex-wrap items-center gap-2 rounded-full border border-border bg-surface px-4 py-1.5 font-mono text-sm tabular">
          {result.discovered.checked} pages checked · {Object.values(result.byIssue).reduce((a, b) => a + b.length, 0)} blocker hits · {Object.values(result.byCheck).reduce((a, b) => a + b.length, 0)} failing checks
        </p>
        <p className="mt-2 text-sm text-muted">
          {result.discovered.source === "sitemap" ? "Sitemap" : result.discovered.source === "links" ? "Home page links" : "No pages found"}: {result.discovered.found} found,{" "}
          {result.discovered.checked} checked{result.discovered.skipped ? `, ${result.discovered.skipped} skipped${result.timedOut ? " (time budget)" : ""}` : ""}.{" "}
          {(result.elapsedMs / 1000).toFixed(0)} s.
        </p>
        <details className="mt-3 rounded-[var(--radius-card)] border border-border bg-surface px-4 py-2">
          <summary className="cursor-pointer text-sm font-medium">Pages checked ({result.pages.length})</summary>
          <ol className="mt-2 max-h-72 space-y-1 overflow-y-auto text-sm">
            {result.pages.map((p) => (
              <li key={p.url} className="flex items-baseline gap-2 truncate">
                <span className="font-mono text-xs tabular text-muted">{p.status ?? p.error ?? "–"}</span>
                <Link href={`/check?url=${encodeURIComponent(p.url)}`} className="truncate text-accent underline underline-offset-2" title={p.url}>
                  {p.url.replace(/^https?:\/\/[^/]+/, "") || "/"}
                </Link>
                {p.issues.length > 0 && <span className="font-mono text-xs text-warn">{p.issues.length}</span>}
              </li>
            ))}
          </ol>
        </details>
      </header>

      {result.robots && (
        <section className="rise rise-1">
          <h3 className="text-lg">robots.txt for the site root</h3>
          <div className="mt-2">
            <IssueCard issue={result.robots} />
          </div>
        </section>
      )}

      <section className="rise rise-1">
        <h3 className="text-lg">Blockers by type</h3>
        {issueGroups.length === 0 ? (
          <p className="mt-1 text-sm text-muted">No blocker rule fired on the checked pages.</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {issueGroups.map((g) => (
              <li key={g.rule.id}>
                <Card>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`font-mono text-xs uppercase ${g.rule.severity === "blocker" ? "text-warn" : "text-muted"}`}>{g.rule.severity}</span>
                    <p className="font-semibold">{g.rule.title}</p>
                    <Tag>
                      {g.urls.length} page{g.urls.length === 1 ? "" : "s"}
                    </Tag>
                  </div>
                  <p className="mt-1 text-sm text-muted">{g.rule.what}</p>
                  <PageList urls={g.urls} />
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rise rise-2">
        <h3 className="text-lg">Data-backed checks failing by type</h3>
        {checkGroups.length === 0 ? (
          <p className="mt-1 text-sm text-muted">Every checked page passes the checks with a measured effect.</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {checkGroups.map(([id, urls]) => (
              <li key={id}>
                <Card>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold">{CHECK_LABELS[id] ?? id}</p>
                    <Tag>
                      {urls.length} page{urls.length === 1 ? "" : "s"}
                    </Tag>
                  </div>
                  <PageList urls={urls} />
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>

      <details className="rise rise-3">
        <summary className="cursor-pointer text-lg">Per-page table</summary>
        <div className="mt-3 overflow-x-auto rounded-[var(--radius-card)] border border-border bg-surface">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="text-left text-xs text-muted">
              <tr className="border-b border-border">
                <th className="px-4 py-2 font-medium">Page</th>
                <th className="px-4 py-2 font-medium">Status</th>
                <th className="px-4 py-2 font-medium">Words</th>
                <th className="px-4 py-2 font-medium">Blockers</th>
                <th className="px-4 py-2 font-medium">Failing checks</th>
              </tr>
            </thead>
            <tbody>
              {result.pages.map((p) => (
                <tr key={p.url} className="border-b border-border last:border-0">
                  <td className="max-w-[320px] truncate px-4 py-2">
                    <Link href={`/check?url=${encodeURIComponent(p.url)}`} className="text-accent underline underline-offset-2" title={p.url}>
                      {p.url.replace(/^https?:\/\//, "")}
                    </Link>
                  </td>
                  <td className="px-4 py-2 font-mono tabular">{p.status ?? p.error ?? "–"}</td>
                  <td className="px-4 py-2 font-mono tabular">{p.wordCount === null ? "–" : p.wordCount.toLocaleString("en-US")}</td>
                  <td className="px-4 py-2 font-mono tabular">{p.issues.length}</td>
                  <td className="px-4 py-2 text-xs text-muted">{p.failing.map((f) => CHECK_LABELS[f] ?? f).join(", ") || "none"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {failed.length > 0 && (
          <p className="mt-2 text-xs text-muted">
            {failed.length} page{failed.length === 1 ? "" : "s"} could not be fetched ({Array.from(new Set(failed.map((p) => p.error))).join(", ")}).
          </p>
        )}
      </details>
    </div>
  );
}

function PageList({ urls }: { urls: string[] }) {
  return (
    <ul className="mt-2 space-y-1 text-sm">
      {urls.slice(0, 10).map((u) => (
        <li key={u} className="truncate">
          <Link href={`/check?url=${encodeURIComponent(u)}`} className="text-accent underline underline-offset-2" title={u}>
            {u.replace(/^https?:\/\//, "")}
          </Link>
        </li>
      ))}
      {urls.length > 10 && <li className="text-xs text-muted">and {urls.length - 10} more</li>}
    </ul>
  );
}
