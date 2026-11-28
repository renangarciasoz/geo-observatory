/**
 * The checklist score (ADR 0012): counts, not a number.
 *   "Blockers: 1 of 7 found · Data-backed checks: 4 of 6 passing"
 *
 * A data-backed check exists only for a metric with a measured effect: page
 * length (length_curve.json) and the five formats (format_effects.json). A
 * check fails when it produced an action. Formats with a negative or
 * non-significant effect can never produce an action, so they are reported as
 * "no action needed" and count as passing; the page says why.
 */
import type { ActionPoint } from "./actions";
import { allFormatEffects, type MeasuredEffect } from "./effects";
import { FORMAT_KEYS, type FormatKey } from "./features";
import type { Issue } from "./blockers";

export type CheckId = "length" | FormatKey;

export interface Check {
  id: CheckId;
  label: string;
  /** "fail" produced an action; "pass" is in range; "info" has no actionable effect. */
  status: "pass" | "fail" | "info";
  /** Why, in one line. */
  note: string;
  effect: MeasuredEffect | null;
}

export interface Checklist {
  blockers: { found: number; total: number; hard: number; warnings: number };
  checks: { passing: number; total: number; items: Check[] };
  /** The one line shown under the title. */
  line: string;
}

export function buildChecks(actions: ActionPoint[], formats: Record<FormatKey, boolean>): Check[] {
  const effects = Object.fromEntries(allFormatEffects().map((e) => [e.key, e])) as Record<FormatKey, MeasuredEffect>;
  const lengthAction = actions.find((a) => a.kind === "length");
  const items: Check[] = [
    {
      id: "length",
      label: "Page length",
      status: lengthAction ? "fail" : "pass",
      note: lengthAction ? `${lengthAction.current.label}, target ${lengthAction.target.label}.` : "In range for the next length band, or the curve is flat from here.",
      effect: lengthAction?.effect ?? null,
    },
  ];
  for (const key of FORMAT_KEYS) {
    const effect = effects[key];
    const action = actions.find((a) => a.id === `format-${key}`);
    if (effect.direction !== "positive") {
      items.push({
        id: key,
        label: effect.label,
        status: "info",
        note: effect.direction === "negative" ? "Negative effect at a fixed length: never an \"add this\"." : "Not significant: never an \"add this\".",
        effect,
      });
      continue;
    }
    items.push({
      id: key,
      label: effect.label,
      status: action ? "fail" : formats[key] ? "pass" : "pass",
      note: action ? "Missing. See the action card." : formats[key] ? "Present." : "Missing, but too few top sources at this length have one for a target.",
      effect,
    });
  }
  return items;
}

export function buildChecklist(issues: Issue[], actions: ActionPoint[], formats: Record<FormatKey, boolean>): Checklist {
  const items = buildChecks(actions, formats);
  const found = issues.filter((i) => i.found);
  const passing = items.filter((c) => c.status !== "fail").length;
  const blockers = {
    found: found.length,
    total: issues.length,
    hard: found.filter((i) => i.severity === "blocker").length,
    warnings: found.filter((i) => i.severity === "warning").length,
  };
  return {
    blockers,
    checks: { passing, total: items.length, items },
    line: `Blockers: ${blockers.found} of ${blockers.total} found · Data-backed checks: ${passing} of ${items.length} passing`,
  };
}
