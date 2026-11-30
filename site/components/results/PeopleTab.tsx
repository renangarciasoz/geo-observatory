"use client";

import { useState } from "react";
import { Callout, Card, CardBody, CardTitle, Tag } from "@/components/cards";
import { criterion, criterionUrl } from "@/lib/a11y/criteria";
import { NOT_CHECKED, PARTLY_CHECKED } from "@/lib/a11y/notChecked";
import { countsLine } from "@/lib/a11y/summary";
import type { A11yReport, A11yResult, A11yStatus } from "@/lib/a11y/types";

export const STATUS_LABEL: Record<A11yStatus, string> = { fail: "failing", needs_review: "needs review", advice: "advice", pass: "passed", none: "none found", not_checked: "not checked" };

export const STATUS_TONE: Record<A11yStatus, "danger" | "warn" | "info" | "default"> = { fail: "danger", needs_review: "warn", advice: "info", pass: "default", none: "default", not_checked: "default" };

export const BASIS_LABEL = { html: "from the HTML", "rendered-html": "from the HTML after JavaScript", computed: "computed by a browser" } as const;

export const RENDER_COMMAND = "npm run a11y -- <url> --render";

/** Groups the rules that ran by their first criterion, in WCAG order. */
export function groupByCriterion(results: A11yResult[]): { id: string; rules: A11yResult[] }[] {
  const groups = new Map<string, A11yResult[]>();
  for (const r of results) {
    const key = r.criteria[0] ?? "none";
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }
  return Array.from(groups, ([id, rules]) => ({ id, rules }));
}

function CriterionLabel({ id }: { id: string }) {
  if (id === "none") return <span>Several criteria</span>;
  const c = criterion(id);
  return (
    <a href={criterionUrl(id)} target="_blank" rel="noopener" className="underline underline-offset-2 hover:text-accent">
      {c.id} {c.name} <span className="font-mono text-xs text-muted">({c.level})</span>
    </a>
  );
}

export function RuleCard({ r }: { r: A11yResult }) {
  const live = r.status === "fail" || r.status === "needs_review" || r.status === "advice" || (r.status === "pass" && r.items.length > 0);
  return (
    <Card tone={STATUS_TONE[r.status]} as="div">
      <div className="flex flex-wrap items-center gap-2">
        <span className={`font-mono text-xs uppercase ${r.status === "fail" ? "text-warn" : "text-muted"}`}>{STATUS_LABEL[r.status]}</span>
        <CardTitle>{r.title}</CardTitle>
        {r.tag === "EXPERIMENT" && <Tag>Not proven</Tag>}
        {r.basis && <Tag>{BASIS_LABEL[r.basis]}</Tag>}
        {live && r.count > 0 && (
          <span className="font-mono text-xs tabular text-muted">
            {r.count} element{r.count === 1 ? "" : "s"}
          </span>
        )}
      </div>
      <p className="mt-1 text-sm text-muted">{r.what}</p>
      {live && r.items.length > 0 && (
        <ul className="mt-2 space-y-1.5">
          {r.items.map((it, i) => (
            <li key={`${it.selector}-${i}`} className="rounded-lg bg-surface-2 px-3 py-2 text-xs">
              <div className="flex flex-wrap items-baseline gap-x-2">
                <span className="font-mono text-muted">{it.selector}</span>
                {it.severity && it.severity !== r.severity && <span className="font-mono uppercase text-muted">{STATUS_LABEL[it.severity]}</span>}
              </div>
              <pre className="mt-0.5 overflow-x-auto whitespace-pre-wrap break-all font-mono text-text">{it.snippet}</pre>
              {it.note && <p className="mt-0.5 text-muted">{it.note}</p>}
            </li>
          ))}
          {r.count > r.items.length && <li className="text-xs text-muted">and {r.count - r.items.length} more.</li>}
        </ul>
      )}
      <CardBody>{r.status === "fail" || r.status === "needs_review" || r.status === "advice" ? r.fix : r.note}</CardBody>
      <p className="mt-2 text-xs text-muted">
        {r.tag === "STANDARD" ? "Standard" : "Experiment"}:{" "}
        <a href={r.source.url} target="_blank" rel="noopener" className="underline underline-offset-2 hover:text-text">
          {r.source.label}
        </a>
        , checked {r.source.checked}
        {r.criteria.length > 1 && <> &middot; also {r.criteria.slice(1).join(", ")}</>}
      </p>
    </Card>
  );
}

export function AutomationCaveat({ report }: { report: A11yReport }) {
  return (
    <Callout variant="caveat" title={report.caveat.text}>
      <ul className="mt-1 space-y-0.5 text-xs">
        {report.caveat.sources.map((s) => (
          <li key={s.url}>
            <a href={s.url} target="_blank" rel="noopener" className="underline underline-offset-2 hover:text-text">
              {s.label}
            </a>
            , checked {s.checked}.
          </li>
        ))}
      </ul>
    </Callout>
  );
}

export function NotCheckedList() {
  return (
    <details className="rounded-[var(--card-radius)] border border-border bg-surface px-5 py-3" data-not-checked>
      <summary className="cursor-pointer text-sm font-medium">What this doesn&apos;t check</summary>
      <p className="mt-2 text-sm text-muted">
        These level A and AA criteria need a person, several pages, or an action on the page. A page passing everything above can still fail any of them.
      </p>
      <ul className="mt-2 space-y-1 text-sm">
        {NOT_CHECKED.map((n) => (
          <li key={n.criterion.id} className="flex flex-wrap gap-x-2">
            <a href={criterionUrl(n.criterion.id)} target="_blank" rel="noopener" className="underline underline-offset-2 hover:text-accent">
              {n.criterion.id} {n.criterion.name}
            </a>
            <span className="text-muted">{n.why}</span>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-sm text-muted">Checked only in part:</p>
      <ul className="mt-1 space-y-1 text-sm">
        {PARTLY_CHECKED.map((p) => (
          <li key={p.id} className="flex flex-wrap gap-x-2">
            <a href={criterionUrl(p.id)} target="_blank" rel="noopener" className="underline underline-offset-2 hover:text-accent">
              {p.id} {criterion(p.id).name}
            </a>
            <span className="text-muted">{p.what}</span>
          </li>
        ))}
      </ul>
    </details>
  );
}

/**
 * The accessibility tree preview, at the top of the Agents tab: one line per
 * node the way Playwright and Claude print it, unnamed controls highlighted
 * as `- button ""`, and a toggle to show only what an agent can act on.
 */
export function TreePreview({ report }: { report: A11yReport }) {
  const t = report.tree;
  const [interactiveOnly, setInteractiveOnly] = useState(false);
  const nodes = interactiveOnly ? t.nodes.filter((n) => n.interactive) : t.nodes;
  return (
    <section aria-labelledby="tree-title" data-tree-preview>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 id="tree-title" className="text-lg">
          What an agent sees
        </h3>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={interactiveOnly} onChange={(e) => setInteractiveOnly(e.target.checked)} />
          Only what it can act on
        </label>
      </div>
      <p className="mt-1 text-sm text-muted">
        Agents that read the tree (Claude in Chrome, Playwright-based agents) get one line per landmark, heading, image and control: a role and a name. A control with no name is one they cannot choose; those lines are marked.{" "}
        {t.kind === "approximate" ? (
          <span className="text-text">Approximate, from the HTML. Run the command line check for the computed tree.</span>
        ) : (
          <span className="text-text">Computed by a browser.</span>
        )}{" "}
        {t.interactiveCount} control{t.interactiveCount === 1 ? "" : "s"}, {t.unnamedCount} without a name.
      </p>
      <pre className="mt-3 max-h-96 overflow-auto rounded-[var(--card-radius)] border border-border bg-surface px-4 py-3 font-mono text-xs leading-relaxed">
        {nodes.length === 0
          ? "Nothing an agent can act on was found in the HTML."
          : nodes.map((n, i) => {
              const unnamed = n.interactive && !n.name;
              return (
                <span key={`${n.selector}-${i}`} className={unnamed ? "block bg-warn/15 text-warn" : "block"} title={n.selector}>
                  {"  ".repeat(interactiveOnly ? 0 : n.depth)}- {n.role} {n.name ? `"${n.name}"` : unnamed ? '""' : ""}
                  {unnamed ? "   no name" : ""}
                </span>
              );
            })}
      </pre>
      {t.truncated > 0 && <p className="mt-1 text-xs text-muted">{t.truncated} more nodes not shown.</p>}
    </section>
  );
}

/** The People tab of the results page: rules grouped by criterion, the caveat, the not-checked list and the tree preview (ADR 0024). */
export function PeopleTab({ report }: { report: A11yReport }) {
  const ran = report.people.filter((r) => r.status !== "not_checked");
  const live = ran.filter((r) => r.status !== "pass");
  const passed = ran.filter((r) => r.status === "pass");
  const rendered = report.people.filter((r) => r.status === "not_checked");
  const groups = groupByCriterion(live);
  return (
    <div className="space-y-8" data-people>
      <section aria-labelledby="people-title">
        <h2 id="people-title" className="scroll-mt-24 text-xl">
          People <span className="font-mono text-sm font-normal text-muted">{countsLine(report.counts)}</span>
        </h2>
        <p className="mt-1 text-sm text-muted">
          Checks from WCAG 2.2 at level A and AA, on the HTML the server sent. The People category of the score, with editorial weights: they come from the standard, not from the citation dataset.
        </p>
        <div className="mt-4">
          <AutomationCaveat report={report} />
        </div>
      </section>

      {groups.length === 0 ? (
        <Callout variant="neutral" title="Every rule that runs on the markup passed">
          The rules that need a browser (contrast, target size, focus, reflow) did not run here.
        </Callout>
      ) : (
        groups.map((g) => (
          <section key={g.id} aria-label={g.id === "none" ? "Several criteria" : `Criterion ${g.id}`}>
            <h3 className="text-base font-medium">
              <CriterionLabel id={g.id} />
            </h3>
            <ul className="mt-3 space-y-3">
              {g.rules.map((r) => (
                <li key={r.id}>
                  <RuleCard r={r} />
                </li>
              ))}
            </ul>
          </section>
        ))
      )}

      <details className="rounded-[var(--card-radius)] border border-border bg-surface px-5 py-3">
        <summary className="cursor-pointer text-sm font-medium">
          {passed.length} rule{passed.length === 1 ? "" : "s"} passed
        </summary>
        <ul className="mt-2 space-y-1.5 text-sm">
          {passed.map((r) => (
            <li key={r.id} className="flex gap-2">
              <span className="text-ok" aria-hidden="true">
                ✓
              </span>
              <span>
                <span className="font-medium">{r.title}.</span> <span className="text-muted">{r.note}</span>{" "}
                <span className="font-mono text-xs text-muted">{r.criteria.join(", ")}</span>
              </span>
            </li>
          ))}
        </ul>
      </details>

      <section aria-labelledby="rendered-title">
        <h3 id="rendered-title" className="text-base font-medium">
          Needs a browser
        </h3>
        <p className="mt-1 text-sm text-muted">
          These rules read computed styles and a live page, so they run on your machine, not on this server:
        </p>
        <pre className="mt-2 overflow-x-auto rounded-lg bg-surface-2 px-3 py-2 font-mono text-xs">{RENDER_COMMAND}</pre>
        <ul className="mt-2 space-y-1 text-sm">
          {rendered.map((r) => (
            <li key={r.id} className="flex flex-wrap gap-x-2">
              <span className="font-medium">{r.title}</span>
              <span className="text-muted">{r.what}</span>
              {r.criteria.length > 0 && (
                <a href={criterionUrl(r.criteria[0])} target="_blank" rel="noopener" className="font-mono text-xs text-muted underline underline-offset-2">
                  {r.criteria[0]}
                </a>
              )}
            </li>
          ))}
        </ul>
      </section>

      <NotCheckedList />
    </div>
  );
}
