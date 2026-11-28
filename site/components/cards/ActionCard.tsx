import Link from "next/link";
import type { ActionPoint, ActionStatus } from "@/lib/actions";
import { Card, CardBody, CardFooter, CardTitle, Tag } from "./Card";

const STATUS_TEXT: Record<ActionStatus, string> = { done: "Fixed", improved: "Improved, not yet in range", no_change: "No change" };

function fmtPoints(v: number): string {
  return `${v > 0 ? "+" : ""}${v.toFixed(1)}`;
}

export function evidenceLine(a: ActionPoint): string {
  const e = a.effect;
  const ci = e.ciLow !== null && e.ciHigh !== null ? `, 95% CI ${fmtPoints(e.ciLow)} to ${fmtPoints(e.ciHigh)}` : ", band medians, no CI";
  return `Effect ${fmtPoints(e.estimate)} percentile points${ci}. n = ${e.n.toLocaleString("en-US")} pages. Target from ${a.n.toLocaleString("en-US")} top sources in this group.`;
}

/** A failing data-backed check: what to change, current to target, the effect with CI and n, a link to the finding. */
export function ActionCard({ action, index, status }: { action: ActionPoint; index: number; status?: ActionStatus | null }) {
  return (
    <Card as="li">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-xs text-muted">{index + 1}</span>
        <CardTitle>{action.title}</CardTitle>
        <Tag tone="accent">{fmtPoints(action.effect.estimate)} points</Tag>
        {status && <Tag tone={status === "done" ? "ok" : "default"}>{STATUS_TEXT[status]}</Tag>}
      </div>
      <CardBody className="text-text">{action.change}</CardBody>
      <p className="mt-2 text-sm text-muted">
        <span className="font-mono tabular text-text">{action.current.label}</span> &rarr; {action.target.label}
      </p>
      <CardFooter>
        {evidenceLine(action)}{" "}
        <Link href={action.effect.findingHref} className="text-accent underline underline-offset-2">
          {action.effect.findingLabel} finding &rarr;
        </Link>
      </CardFooter>
    </Card>
  );
}
