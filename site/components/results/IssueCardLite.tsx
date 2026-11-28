import { Card, Tag } from "@/components/ui";
import type { Issue } from "@/lib/blockers";

/** One blocker rule with its evidence and fix. Works in server and client components. */
export function IssueCard({ issue, status = null }: { issue: Issue; status?: "new" | null }) {
  return (
    <Card className={`flex flex-col gap-2 ${issue.severity === "blocker" && issue.found ? "border-warn/50" : ""}`}>
      <div className="flex flex-wrap items-center gap-2">
        <span className={`font-mono text-xs uppercase ${issue.severity === "blocker" && issue.found ? "text-warn" : "text-muted"}`}>{issue.found ? issue.severity : "ok"}</span>
        <p className="font-semibold">{issue.title}</p>
        {status === "new" && <Tag>New since last check</Tag>}
      </div>
      {issue.evidence && <pre className="overflow-x-auto whitespace-pre-wrap break-all rounded-lg bg-surface-2 px-3 py-2 font-mono text-xs">{issue.evidence}</pre>}
      <p className="text-sm text-muted">{issue.fix}</p>
    </Card>
  );
}
