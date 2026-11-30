"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Callout, Card, CardBody, CardTitle, IssueCard, Tag } from "@/components/cards";
import { SiteOverview } from "@/components/site/SiteOverview";
import { INDUSTRY_LABELS } from "@/components/Composer";
import { PEOPLE_RULES } from "@/lib/a11y/rules";
import { BLOCKER_RULES, type BlockerId } from "@/lib/blockers";
import type { CheckFailure, SitePageResult, SiteRun } from "@/lib/checkTypes";
import { FORMAT_LABELS } from "@/lib/effects";
import { MAX_SITE_PAGES } from "@/lib/siteUrls";
import { crawlSite, discoverSite } from "@/lib/siteRunner";
import { clearSiteRun, loadSiteRun, saveSiteRun, siteKey, summarize } from "@/lib/siteStore";
import { CATEGORIES, scoreBand, type CategoryId } from "@/lib/weights";

const CHECK_LABELS: Record<string, string> = { length: "Page length", ...FORMAT_LABELS };
const RULE_BY_ID = Object.fromEntries(BLOCKER_RULES.map((r) => [r.id, r])) as Record<BlockerId, (typeof BLOCKER_RULES)[number]>;
const A11Y_TITLE: Record<string, string> = Object.fromEntries(PEOPLE_RULES.map((r) => [r.id, r.title]));

type Phase = "idle" | "loading" | "discovering" | "running" | "saved" | "error";

function checkHref(url: string, industry: string, question = ""): string {
  const q = new URLSearchParams({ url });
  if (question) q.set("q", question);
  if (industry !== "all") q.set("industry", industry);
  return `/check?${q.toString()}`;
}

function pathOf(url: string): string {
  try {
    const u = new URL(url);
    return (u.pathname + u.search) || "/";
  } catch {
    return url;
  }
}

/**
 * Site mode (ADR 0015). One run per host, kept in this browser: coming back
 * shows the saved run, "Check again" starts over, an unfinished run resumes.
 * The server never sees more than one page at a time.
 */
export function SiteClient() {
  const params = useSearchParams();
  const firstUrl = params.get("url");
  const target = firstUrl ?? params.get("domain") ?? "";
  const host = target ? siteKey(target) : "";
  const industryParam = params.get("industry") ?? "all";
  const questionParam = params.get("q") ?? "";
  const [phase, setPhase] = useState<Phase>(host ? "loading" : "idle");
  const [run, setRun] = useState<SiteRun | null>(null);
  const [error, setError] = useState<CheckFailure["error"] | null>(null);
  const stopRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  const runRef = useRef<SiteRun | null>(null);
  const lastSave = useRef(0);

  const commit = useCallback((next: SiteRun, force = false) => {
    runRef.current = next;
    setRun(next);
    const now = Date.now();
    if (force || now - lastSave.current > 1500) {
      lastSave.current = now;
      saveSiteRun(next);
    }
  }, []);

  /** Runs the crawl for `base` (a fresh or a resumed run) until done, stopped, or the limit. */
  const crawl = useCallback(
    async (base: SiteRun, controller: AbortController) => {
      stopRef.current = false;
      setPhase("running");
      commit({ ...base, status: "running" }, true);
      const ended = await crawlSite({
        host: base.domain,
        industry: base.industry,
        question: base.question,
        first: base.first,
        queue: base.queue,
        done: base.pages.map((p) => p.url),
        signal: controller.signal,
        stopped: () => stopRef.current,
        onPage: (page, queue) => {
          const cur = runRef.current ?? base;
          if (controller.signal.aborted) return;
          commit({ ...cur, pages: [...cur.pages, page], queue, updatedAt: new Date().toISOString() });
        },
      });
      if (controller.signal.aborted) return;
      const cur = runRef.current ?? base;
      commit({ ...cur, status: ended, updatedAt: new Date().toISOString() }, true);
      setPhase("saved");
    },
    [commit],
  );

  /** Discovery, then a fresh crawl. */
  const start = useCallback(
    (controller: AbortController) => {
      setError(null);
      setPhase("discovering");
      (async () => {
        try {
          const found = await discoverSite(host, controller.signal);
          if (controller.signal.aborted) return;
          const queue = [...(firstUrl ? [firstUrl] : []), ...found.pages];
          if (queue.length === 0) queue.push(`https://${host}/`);
          const fresh: SiteRun = {
            version: 1,
            domain: host,
            industry: industryParam,
            first: firstUrl,
            question: questionParam,
            startedAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            status: "running",
            source: found.source,
            sitemapCount: found.source === "sitemap" ? found.pages.length : 0,
            robots: found.robots,
            llmsTxt: found.llmsTxt,
            pages: [],
            queue,
          };
          await crawl(fresh, controller);
        } catch (err) {
          if (controller.signal.aborted) return;
          setError((err as { error?: CheckFailure["error"] }).error ?? { code: "unknown", message: "Couldn't read this site." });
          setPhase("error");
        }
      })();
    },
    [crawl, host, firstUrl, industryParam, questionParam],
  );

  // On arrival: show the saved run for this host if there is one, otherwise start.
  useEffect(() => {
    if (!host) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const saved = loadSiteRun(host);
    if (saved && params.get("rerun") !== "1") {
      runRef.current = saved;
      setRun(saved);
      setPhase("saved");
    } else {
      runRef.current = null;
      setRun(null);
      start(controller);
    }
    return () => controller.abort();
    // params is read once per URL change; the keys that matter are in the deps.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [host, firstUrl, industryParam, questionParam, params.get("rerun"), start]);

  const stop = () => {
    stopRef.current = true;
  };

  const resume = () => {
    const cur = runRef.current;
    if (!cur) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    void crawl(cur, controller);
  };

  const again = () => {
    clearSiteRun(host);
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    runRef.current = null;
    setRun(null);
    start(controller);
  };

  return (
    <div>
      {phase === "discovering" && (
        <p className="mt-8 text-sm text-muted" aria-live="polite">
          Reading robots.txt and the sitemap of {host}&hellip;
        </p>
      )}

      {phase === "error" && error && (
        <div className="mt-8">
          <Callout variant="warn" title="Couldn't check this site">
            {error.message}
          </Callout>
        </div>
      )}

      {run && phase !== "error" && <RunView run={run} wanted={firstUrl} phase={phase} onStop={stop} onResume={resume} onAgain={again} />}
    </div>
  );
}

function RunView({ run, wanted, phase, onStop, onResume, onAgain }: { run: SiteRun; wanted: string | null; phase: Phase; onStop: () => void; onResume: () => void; onAgain: () => void }) {
  const s = summarize(run);
  const total = run.pages.length + run.queue.length;
  const running = phase === "running";

  // Group by blocker rule and by failing check, most pages first.
  const { issueGroups, checkGroups } = useMemo(() => {
    const byIssue = new Map<BlockerId, SitePageResult[]>();
    const byCheck = new Map<string, SitePageResult[]>();
    for (const p of run.pages) {
      for (const i of p.issues) byIssue.set(i.id, [...(byIssue.get(i.id) ?? []), p]);
      // Utility pages (privacy, contact, index) are not asked for comparisons or length (lib/pageKinds.ts).
      if (p.kind === "utility") continue;
      for (const c of p.failing) byCheck.set(c.id, [...(byCheck.get(c.id) ?? []), p]);
    }
    const issueGroups = Array.from(byIssue.entries())
      .map(([rid, pages]) => ({ rule: RULE_BY_ID[rid], pages }))
      .sort((a, b) => (a.rule.severity === b.rule.severity ? b.pages.length - a.pages.length : a.rule.severity === "blocker" ? -1 : 1));
    const checkGroups = Array.from(byCheck.entries())
      .map(([cid, pages]) => ({ id: cid, label: CHECK_LABELS[cid] ?? cid, pages }))
      .sort((a, b) => b.pages.length - a.pages.length);
    return { issueGroups, checkGroups };
  }, [run.pages]);

  // The page the visitor typed: in a fresh run it is checked first; in a saved run it may be any row, or missing.
  const wantedUrl = wanted ?? run.first;
  const first = wantedUrl ? run.pages.find((p) => p.url === wantedUrl) ?? null : null;
  const wantedMissing = Boolean(wantedUrl && !first && !running && !run.queue.includes(wantedUrl));
  const unfetched = run.pages.filter((p) => !p.ok);
  const final = phase === "saved";

  return (
    <div className="mt-8 space-y-10" data-site-results={final ? "final" : "running"}>
      <header className="rise">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 className="text-2xl">{run.domain}</h2>
          <p className="text-sm text-muted">
            {run.source === "sitemap" ? `${run.sitemapCount.toLocaleString("en-US")} pages in the sitemap, plus links we followed` : run.source === "links" ? "No sitemap; following links from the home page" : "No sitemap or links found"}
            {run.industry !== "all" ? ` · compared with ${INDUSTRY_LABELS[run.industry] ?? run.industry}` : ""}
          </p>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <div className="h-2 min-w-[200px] flex-1 overflow-hidden rounded-full bg-border" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={run.pages.length} aria-label="Pages checked">
            <div className="h-2 rounded-full bg-accent transition-[width] duration-300" style={{ width: `${total ? (run.pages.length / total) * 100 : 0}%` }} />
          </div>
          <span className="font-mono text-sm tabular">
            {run.pages.length.toLocaleString("en-US")} of {total.toLocaleString("en-US")}
            {running ? " so far" : ""}
          </span>
          {running && (
            <button type="button" onClick={onStop} className="rounded-full border border-border px-3 py-1 text-sm hover:border-accent hover:text-accent">
              Stop
            </button>
          )}
          {!running && phase === "saved" && run.queue.length > 0 && (
            <button type="button" onClick={onResume} className="rounded-full bg-accent px-3 py-1 text-sm font-medium text-on-accent hover:opacity-90">
              Resume ({run.queue.length.toLocaleString("en-US")} to go)
            </button>
          )}
          {!running && (
            <button type="button" onClick={onAgain} className="rounded-full border border-border px-3 py-1 text-sm hover:border-accent hover:text-accent">
              Check again
            </button>
          )}
          {run.status === "stopped" && !running && <Tag>stopped</Tag>}
          {run.status === "limit" && <Tag tone="warn">stopped at {MAX_SITE_PAGES.toLocaleString("en-US")} pages</Tag>}
          {run.status === "done" && <Tag tone="ok">done</Tag>}
        </div>
        <p className="mt-2 text-xs text-muted">
          {final ? `Checked ${new Date(run.updatedAt).toLocaleString("en-US")}. ` : ""}Saved in this browser only. Nothing is stored on our side.
        </p>
      </header>

      {(first || wantedMissing) && (
        <section className="rise rise-1" aria-labelledby="your-page">
          <h3 id="your-page" className="text-lg">
            The page you typed
          </h3>
          <div className="mt-2">
            {first ? (
              <div className="rounded-[var(--card-radius)] border border-border bg-surface">
                <PageRow page={first} industry={run.industry} question={run.question} open />
              </div>
            ) : (
              <p className="text-sm text-muted">
                {pathOf(wantedUrl ?? "")} is not in the saved run for {run.domain}.{" "}
                <button type="button" onClick={onAgain} className="text-accent underline underline-offset-2">
                  Check the site again
                </button>{" "}
                to include it, or{" "}
                <a href={checkHref(wantedUrl ?? "", run.industry, run.question)} target="_blank" rel="noopener" className="text-accent underline underline-offset-2">
                  check that page alone
                </a>
                .
              </p>
            )}
          </div>
        </section>
      )}

      <div className="rise rise-1">
        <SiteOverview run={run} running={running} />
      </div>

      {run.robots && (
        <section className="rise rise-2">
          <h3 className="text-lg">robots.txt for the site root</h3>
          <div className="mt-2">
            <IssueCard issue={run.robots} />
          </div>
        </section>
      )}

      <section className="rise rise-2" aria-labelledby="improve">
        <h3 id="improve" className="text-lg">
          What to improve, by pages affected
        </h3>
        {issueGroups.length === 0 && checkGroups.length === 0 ? (
          <p className="mt-1 text-sm text-muted">{s.checked ? "No blocker rule fired and every fetched page passes the checks with a measured effect." : "Waiting for the first page."}</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {issueGroups.map((g) => (
              <Card key={g.rule.id} as="li" tone={g.rule.severity === "blocker" ? "danger" : "warn"}>
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`font-mono text-xs uppercase ${g.rule.severity === "blocker" ? "text-warn" : "text-muted"}`}>{g.rule.severity}</span>
                  <CardTitle>{g.rule.title}</CardTitle>
                  <Tag>
                    {g.pages.length.toLocaleString("en-US")} page{g.pages.length === 1 ? "" : "s"}
                  </Tag>
                </div>
                <CardBody>{g.rule.what}</CardBody>
                <AffectedPages pages={g.pages} industry={run.industry} detail={(p) => p.issues.find((i) => i.id === g.rule.id)?.evidence ?? ""} />
              </Card>
            ))}
            {checkGroups.map((g) => (
              <Card key={g.id} as="li">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs uppercase text-muted">data-backed check</span>
                  <CardTitle>{g.label}</CardTitle>
                  <Tag>
                    {g.pages.length.toLocaleString("en-US")} page{g.pages.length === 1 ? "" : "s"}
                  </Tag>
                </div>
                <CardBody>Outside the top-source range, with a measured effect. Open the full check of a page for the target numbers.</CardBody>
                <AffectedPages pages={g.pages} industry={run.industry} detail={(p) => p.failing.find((c) => c.id === g.id)?.note ?? ""} />
              </Card>
            ))}
          </ul>
        )}
      </section>

      <section className="rise rise-3" aria-labelledby="all-pages">
        <h3 id="all-pages" className="text-lg">
          All pages
        </h3>
        <p className="mt-1 text-sm text-muted">Open a row for its blockers and failing checks; the full check opens in a new tab.</p>
        <ol className="mt-3 divide-y divide-border rounded-[var(--card-radius)] border border-border bg-surface">
          {run.pages.map((p) => (
            <li key={p.url}>
              <PageRow page={p} industry={run.industry} question={p.url === run.first ? run.question : ""} />
            </li>
          ))}
          {run.queue.slice(0, running ? 3 : 0).map((u) => (
            <li key={u} className="flex items-center gap-3 px-4 py-2 text-sm text-muted">
              <span className="w-12 shrink-0 font-mono text-xs">&hellip;</span>
              <span className="truncate">{pathOf(u)}</span>
            </li>
          ))}
        </ol>
        {unfetched.length > 0 && (
          <p className="mt-2 text-xs text-muted">
            {unfetched.length.toLocaleString("en-US")} page{unfetched.length === 1 ? "" : "s"} could not be fetched; they count as blocked.
          </p>
        )}
      </section>
    </div>
  );
}

function AffectedPages({ pages, industry, detail }: { pages: SitePageResult[]; industry: string; detail: (p: SitePageResult) => string }) {
  return (
    <details className="mt-2">
      <summary className="cursor-pointer text-sm text-accent">Show pages</summary>
      <ul className="mt-2 max-h-72 space-y-1 overflow-y-auto text-sm">
        {pages.map((p) => (
          <li key={p.url} className="flex flex-wrap items-baseline gap-x-2">
            <a href={checkHref(p.url, industry)} target="_blank" rel="noopener" className="text-accent underline underline-offset-2" title={p.url}>
              {pathOf(p.url)}
            </a>
            {detail(p) && <span className="text-xs text-muted">{detail(p)}</span>}
          </li>
        ))}
      </ul>
    </details>
  );
}

const CATEGORY_LABEL: Record<CategoryId, string> = Object.fromEntries(CATEGORIES.map((c) => [c.id, c.label])) as Record<CategoryId, string>;

/** Lighthouse's bands as background and text classes (lib/weights.ts). */
function scoreClass(v: number | null): string {
  if (v === null) return "bg-surface-2 text-muted";
  const tone = scoreBand(v).tone;
  return tone === "ok" ? "bg-ok/15 text-ok" : tone === "accent" ? "bg-accent/15 text-accent" : "bg-warn/15 text-warn";
}

function PageRow({ page, industry, question, open = false }: { page: SitePageResult; industry: string; question: string; open?: boolean }) {
  const hard = page.issues.filter((i) => i.severity === "blocker").length + (page.ok ? 0 : 1);
  const warn = page.issues.filter((i) => i.severity === "warning").length;
  const tone = hard ? "text-warn" : warn ? "text-muted" : "text-ok";
  return (
    <details open={open} className="group">
      <summary className="flex cursor-pointer flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 text-sm hover:bg-surface-2">
        <span className={`w-10 shrink-0 rounded-md px-1.5 py-0.5 text-center font-mono text-xs font-medium tabular ${scoreClass(page.score)}`} title="Overall readiness score, 0 to 100">
          {page.score ?? "–"}
        </span>
        <span className="min-w-0 flex-1 truncate" title={page.url}>
          {pathOf(page.url)}
        </span>
        {page.kind === "utility" && <Tag>utility</Tag>}
        <span className="hidden gap-1 font-mono text-xs tabular text-muted sm:flex" aria-label="Category scores: AI answers, Crawl and index, People, Agents">
          {(["ai", "crawl", "people", "agents"] as const).map((c) => (
            <span key={c} className={`w-8 rounded px-1 text-center ${page.scores && page.scores[c] !== null ? scoreClass(page.scores[c]) : "bg-surface-2"}`} title={CATEGORY_LABEL[c]}>
              {page.scores && page.scores[c] !== null ? page.scores[c] : "–"}
            </span>
          ))}
        </span>
        <span className={`font-mono text-xs tabular ${tone}`}>
          {!page.ok
            ? "not fetched"
            : hard
              ? `${hard} blocker${hard === 1 ? "" : "s"}`
              : warn
                ? `${warn} warning${warn === 1 ? "" : "s"}`
                : page.failing.length && page.kind !== "utility"
                  ? `${page.failing.length} check${page.failing.length === 1 ? "" : "s"} failing`
                  : "clean"}
        </span>
      </summary>
      <div className="space-y-2 border-t border-border bg-surface-2 px-4 py-3 text-sm">
        <p className="text-muted">
          {page.ok ? (
            <>
              {page.title || "No title"}
              {page.status ? ` · HTTP ${page.status}` : ""}
              {page.wordCount != null ? ` · ${page.wordCount.toLocaleString("en-US")} words` : ""}
              {page.checklistLine ? ` · ${page.checklistLine}` : ""}
            </>
          ) : (
            <>Not fetched: {page.error}</>
          )}
        </p>
        {page.issues.length > 0 && (
          <ul className="space-y-1">
            {page.issues.map((i) => (
              <li key={i.id}>
                <span className={`font-mono text-xs uppercase ${i.severity === "blocker" ? "text-warn" : "text-muted"}`}>{i.severity}</span> {RULE_BY_ID[i.id]?.title ?? i.id}
                {i.evidence && <span className="text-muted"> · {i.evidence}</span>}
              </li>
            ))}
          </ul>
        )}
        {page.kind === "utility" && <p className="text-xs text-muted">A utility page (privacy, contact, index): no AI answers score; the overall uses the other three categories.</p>}
        {page.a11y && (
          <p className="text-xs text-muted">
            People: {page.a11y.fail} failing{page.a11y.needs_review ? `, ${page.a11y.needs_review} need${page.a11y.needs_review === 1 ? "s" : ""} review` : ""}
            {page.a11y.failing.length ? ` (${page.a11y.failing.map((f) => `${A11Y_TITLE[f.id] ?? f.id}: ${f.count}`).join("; ")})` : ""}
            {page.a11y.agents ? `. Agents: Read ${page.a11y.agents.read.pass} of ${page.a11y.agents.read.total}, Act ${page.a11y.agents.act.pass} of ${page.a11y.agents.act.total}, Declare ${page.a11y.agents.declare.pass} of ${page.a11y.agents.declare.total}` : ""}.
          </p>
        )}
        {page.failing.length > 0 && page.kind !== "utility" && (
          <ul className="space-y-1">
            {page.failing.map((c) => (
              <li key={c.id}>
                <span className="font-mono text-xs uppercase text-muted">check</span> {CHECK_LABELS[c.id] ?? c.id}
                {c.note && <span className="text-muted"> · {c.note}</span>}
              </li>
            ))}
          </ul>
        )}
        <p>
          <a href={checkHref(page.url, industry, question)} target="_blank" rel="noopener" className="text-accent underline underline-offset-2">
            Open the full check in a new tab {"↗"}
          </a>
        </p>
      </div>
    </details>
  );
}
