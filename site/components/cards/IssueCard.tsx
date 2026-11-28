import type { Issue } from "@/lib/blockers";
import { Card, CardBody, CardTitle, Tag } from "./Card";

/** One blocker rule with its evidence and fix. Severity sets the border and the eyebrow colour. */
export function IssueCard({ issue, status = null }: { issue: Issue; status?: "new" | null }) {
  const live = issue.found;
  const tone = !live ? "default" : issue.severity === "blocker" ? "danger" : "warn";
  return (
    <Card tone={tone} as="div">
      <div className="flex flex-wrap items-center gap-2">
        <span className={`font-mono text-xs uppercase ${live && issue.severity === "blocker" ? "text-warn" : "text-muted"}`}>{live ? issue.severity : "ok"}</span>
        <CardTitle>{issue.title}</CardTitle>
        {status === "new" && <Tag tone="warn">New since last check</Tag>}
      </div>
      {issue.evidence && <pre className="mt-2 overflow-x-auto whitespace-pre-wrap break-all rounded-lg bg-surface-2 px-3 py-2 font-mono text-xs text-text">{issue.evidence}</pre>}
      <CardBody>{issue.fix}</CardBody>
    </Card>
  );
}
