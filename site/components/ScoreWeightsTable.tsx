import { AGENT_RULES } from "@/lib/a11y/agents";
import { PEOPLE_RULES, RENDERED_RULES } from "@/lib/a11y/rules";
import { BLOCKER_RULES } from "@/lib/blockers";
import { computeScore, lengthControlPoints } from "@/lib/score";
import { AGENT_WEIGHTS, CATEGORIES, CRAWL_WEIGHTS, EVIDENCE_LABEL, EVIDENCE_MEANING, PEOPLE_WEIGHTS, type Evidence } from "@/lib/weights";

/**
 * The public weights table (ADR 0027), rendered from the same module the
 * score reads, so the page cannot drift from the code. Server component.
 */
export function ScoreWeightsTable() {
  const ai = computeScore({ wordCount: 5000, formats: { definition: true, comparison: true }, issues: [] });
  const rows: { category: string; audit: string; evidence: Evidence; weight: string; reason: string }[] = [];
  for (const p of ai.parts) {
    rows.push({
      category: "AI answers",
      audit: p.label,
      evidence: "measured",
      weight: `${p.weight.toFixed(1)} points (${p.max} of 100)`,
      reason: p.id === "length" ? `${p.source}. Credit is continuous between the control points below.` : `${p.source}; full credit when present.`,
    });
  }
  for (const r of BLOCKER_RULES) rows.push({ category: "Crawl & index", audit: r.title, evidence: "standard", weight: `${CRAWL_WEIGHTS[r.id].weight}${r.severity === "blocker" ? ", and a found blocker sets the category and AI answers to 0" : ""}`, reason: CRAWL_WEIGHTS[r.id].reason });
  for (const r of [...PEOPLE_RULES, ...RENDERED_RULES]) rows.push({ category: "People", audit: `${r.title}${r.runs === "rendered" ? " (coming soon)" : ""}`, evidence: "standard", weight: `${PEOPLE_WEIGHTS[r.id].weight}${r.severity !== "fail" ? ", listed, not scored" : ""}`, reason: PEOPLE_WEIGHTS[r.id].reason });
  for (const r of AGENT_RULES) rows.push({ category: `Agents, ${r.subgroup}`, audit: r.title, evidence: r.subgroup === "declare" || r.tag === "EXPERIMENT" ? "not_proven" : "standard", weight: `${AGENT_WEIGHTS[r.id].weight}${r.severity !== "fail" && r.subgroup !== "declare" ? ", listed, not scored" : ""}`, reason: AGENT_WEIGHTS[r.id].reason });
  const points = lengthControlPoints();

  return (
    <div className="space-y-6">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <caption className="sr-only">The four categories and their share of the overall score</caption>
          <thead className="text-left text-xs text-muted">
            <tr>
              <th className="py-1 pr-3 font-medium">Category</th>
              <th className="py-1 pr-3 font-medium">Share of the overall</th>
              <th className="py-1 font-medium">Why</th>
            </tr>
          </thead>
          <tbody>
            {CATEGORIES.map((c) => (
              <tr key={c.id} className="border-t border-border align-top">
                <td className="py-2 pr-3 font-medium">{c.label}</td>
                <td className="py-2 pr-3 font-mono tabular">{c.weight}%</td>
                <td className="py-2 text-muted">{c.reason}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="space-y-1 text-sm">
        {(Object.keys(EVIDENCE_LABEL) as Evidence[]).map((e) => (
          <li key={e}>
            <span className="font-medium">{EVIDENCE_LABEL[e]}:</span> <span className="text-muted">{EVIDENCE_MEANING[e]}</span>
          </li>
        ))}
      </ul>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <caption className="sr-only">Every audit with its evidence badge, its weight inside its category and the reason for the weight</caption>
          <thead className="text-left text-xs text-muted">
            <tr>
              <th className="py-1 pr-3 font-medium">Category</th>
              <th className="py-1 pr-3 font-medium">Audit</th>
              <th className="py-1 pr-3 font-medium">Evidence</th>
              <th className="py-1 pr-3 font-medium">Weight</th>
              <th className="py-1 font-medium">Why this weight</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={`${r.category}-${r.audit}`} className="border-t border-border align-top">
                <td className="py-2 pr-3 text-muted">{r.category}</td>
                <td className="py-2 pr-3">{r.audit}</td>
                <td className="py-2 pr-3 font-mono text-xs">{EVIDENCE_LABEL[r.evidence]}</td>
                <td className="py-2 pr-3 font-mono text-xs tabular">{r.weight}</td>
                <td className="py-2 text-muted">{r.reason}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <caption className="text-left text-sm font-medium">The length audit&apos;s control points, from the length curve</caption>
          <thead className="text-left text-xs text-muted">
            <tr>
              <th className="py-1 pr-3 font-medium">Band</th>
              <th className="py-1 pr-3 font-medium">Control point, words</th>
              <th className="py-1 pr-3 font-medium">Median influence percentile, platforms averaged</th>
              <th className="py-1 font-medium">Credit</th>
            </tr>
          </thead>
          <tbody>
            {points.map((p) => (
              <tr key={p.band} className="border-t border-border">
                <td className="py-2 pr-3">{p.band}</td>
                <td className="py-2 pr-3 font-mono text-xs tabular">{p.words.toLocaleString("en-US")}</td>
                <td className="py-2 pr-3 font-mono text-xs tabular">{p.points.toFixed(1)}</td>
                <td className="py-2 font-mono text-xs tabular">{p.credit.toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
