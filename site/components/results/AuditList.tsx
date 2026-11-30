import { Tag } from "@/components/cards";
import type { Audit, CategoryScore } from "@/lib/audits";
import { EVIDENCE_LABEL } from "@/lib/weights";

const STATUS_LABEL: Record<Audit["status"], string> = {
  pass: "Passed",
  fail: "Failing",
  needs_review: "Needs review",
  advice: "Advice",
  not_applicable: "Not applicable",
  coming_soon: "Coming soon",
};

export function EvidenceBadge({ evidence }: { evidence: Audit["evidence"] }) {
  return <Tag tone={evidence === "measured" ? "accent" : evidence === "standard" ? "default" : "warn"}>{EVIDENCE_LABEL[evidence]}</Tag>;
}

function pts(a: Audit): string {
  if (a.status === "fail") {
    const lost = a.max - a.earned;
    return a.earned > 0 ? `${a.earned.toFixed(0)} of ${a.max.toFixed(0)} pts` : `−${lost.toFixed(lost < 1 ? 1 : 0)} pts`;
  }
  if (a.status === "pass") return `${a.max.toFixed(0)} pts`;
  return "not scored";
}

/** One audit: a one-line title with the badge and the points, the detail on demand. */
export function AuditRow({ a, open = false }: { a: Audit; open?: boolean }) {
  const mark = a.status === "fail" ? "✕" : a.status === "pass" ? "✓" : "–";
  const tone = a.status === "fail" ? "text-warn" : a.status === "pass" ? "text-ok" : "text-muted";
  return (
    <details open={open} className="group border-b border-border last:border-0">
      <summary className="flex cursor-pointer flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-sm hover:bg-surface-2">
        <span className={`w-4 shrink-0 text-center ${tone}`} aria-hidden="true">
          {mark}
        </span>
        <span className="sr-only">{STATUS_LABEL[a.status]}:</span>
        <span className="min-w-0 flex-1 font-medium">{a.title}</span>
        <EvidenceBadge evidence={a.evidence} />
        <span className={`w-24 shrink-0 text-right font-mono text-xs tabular ${a.status === "fail" ? "text-warn" : "text-muted"}`}>{pts(a)}</span>
      </summary>
      <div className="space-y-2 bg-surface-2 px-3 py-3 text-sm">
        <p>{a.detail}</p>
        {a.items.length > 0 && (
          <ul className="space-y-1">
            {a.items.map((it, i) => (
              <li key={i} className="font-mono text-xs">
                {it.selector && <span className="text-muted">{it.selector} </span>}
                <span className="break-all">{it.snippet}</span>
                {it.note && <span className="text-muted"> · {it.note}</span>}
              </li>
            ))}
          </ul>
        )}
        {a.fix && (
          <p>
            <span className="font-medium">Fix:</span> {a.fix}
          </p>
        )}
        <p className="text-xs text-muted">
          Weight {a.weight % 1 === 0 ? a.weight : a.weight.toFixed(1)} in its category.{" "}
          {a.source && (
            <>
              Source:{" "}
              <a href={a.source.url} className="underline underline-offset-2 hover:text-text" {...(a.source.url.startsWith("http") ? { target: "_blank", rel: "noopener" } : {})}>
                {a.source.label}
              </a>
              , checked {a.source.checked}.
            </>
          )}
        </p>
      </div>
    </details>
  );
}

/**
 * One category: failing audits first, most points lost first, each a one-line
 * row that opens for the evidence, the fix and the source; then the rest
 * collapsed (passed, needs review, advice, not applicable, coming soon).
 */
export function CategoryAudits({ category, id }: { category: CategoryScore; id: string }) {
  const failing = category.audits.filter((a) => a.status === "fail").sort((a, b) => b.max - b.earned - (a.max - a.earned));
  const review = category.audits.filter((a) => a.status === "needs_review" || a.status === "advice");
  const passed = category.audits.filter((a) => a.status === "pass");
  const rest = category.audits.filter((a) => a.status === "not_applicable" || a.status === "coming_soon");
  const n = (xs: Audit[], word: string) => `${xs.length} ${word}`;
  return (
    <section aria-labelledby={`${id}-title`} className="rounded-[var(--card-radius)] border border-border bg-surface">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border px-3 py-2">
        <h3 id={`${id}-title`} className="text-base font-semibold">
          {category.label}{" "}
          <span className="font-mono text-sm font-normal text-muted">{category.score === null ? "not applicable" : `${category.score} of 100`}</span>
        </h3>
        <span className="text-xs text-muted">{category.weight}% of the overall</span>
      </div>
      {category.gatedBy && <p className="border-b border-border bg-surface-2 px-3 py-2 text-sm text-warn">0 while the blocker &ldquo;{category.gatedBy}&rdquo; stands. The audits below show what the page would earn.</p>}
      {failing.length > 0 ? (
        <div>
          {failing.map((a) => (
            <AuditRow key={a.id} a={a} />
          ))}
        </div>
      ) : category.score !== null ? (
        <p className="px-3 py-2 text-sm text-muted">Every scored audit passes.</p>
      ) : (
        <p className="px-3 py-2 text-sm text-muted">{rest[0]?.detail ?? "Nothing to score here."}</p>
      )}
      {review.length > 0 && (
        <details className="border-t border-border">
          <summary className="cursor-pointer px-3 py-2 text-sm text-muted hover:text-text">{n(review, review.length === 1 ? "audit needs a person" : "audits need a person")}, not scored</summary>
          <div>
            {review.map((a) => (
              <AuditRow key={a.id} a={a} />
            ))}
          </div>
        </details>
      )}
      {passed.length > 0 && (
        <details className="border-t border-border">
          <summary className="cursor-pointer px-3 py-2 text-sm text-muted hover:text-text">{n(passed, "passed")}</summary>
          <div>
            {passed.map((a) => (
              <AuditRow key={a.id} a={a} />
            ))}
          </div>
        </details>
      )}
      {rest.length > 0 && category.score !== null && (
        <details className="border-t border-border">
          <summary className="cursor-pointer px-3 py-2 text-sm text-muted hover:text-text">{n(rest, rest.every((a) => a.status === "coming_soon") ? "coming soon" : "not applicable")}</summary>
          <div>
            {rest.map((a) => (
              <AuditRow key={a.id} a={a} />
            ))}
          </div>
        </details>
      )}
    </section>
  );
}
