/**
 * The readiness score, 0 to 100 (ADR 0023). Asked for by the owner after
 * ADR 0012 had ruled a score out; built so that every point traces to a
 * measured effect and the composition is shown next to the number.
 *
 * How it is built:
 * - Each data-backed check weighs as many points as the data says it can move
 *   the influence percentile. Page length: the rise of the pooled length curve
 *   from the shortest band to the longest (length_curve.json). A definition
 *   and a comparison: their linear-model coefficients (format_effects.json).
 *   Formats with a negative or non-significant effect carry no weight.
 * - Length earns credit in proportion to how far up the curve the page's band
 *   sits; a format earns full credit when present.
 * - A hard blocker (a page an AI crawler cannot read or index) sets the score
 *   to 0, because nothing else matters until it is fixed. Warnings do not
 *   change the number; they are listed.
 *
 * It is not a chance of being cited: the dataset only has cited pages and the
 * model explains about a fifth of the variation. It says how much of what the
 * top sources measurably do, this page does.
 */
import type { Issue } from "./blockers";
import { bandSummary, formatEffect } from "./effects";
import { LENGTH_BANDS, type FormatKey, type LengthBand } from "./features";

export interface ScorePart {
  id: "length" | FormatKey;
  label: string;
  /** Influence percentile points the check can move, from the data. */
  weight: number;
  /** 0 to 1. */
  credit: number;
  /** Points of the 100 this part is worth, and how many it earned. */
  max: number;
  earned: number;
  source: string;
}

export interface Score {
  /** 0 to 100. */
  value: number;
  /** True when a hard blocker forced the value to 0. */
  gated: boolean;
  parts: ScorePart[];
  /** One sentence for the UI and the report. */
  note: string;
}

export interface ScoreInput {
  band: LengthBand;
  formats: Partial<Record<FormatKey, boolean>>;
  issues: Pick<Issue, "severity" | "found">[];
}

/** The rise of the pooled length curve, and where a band sits on it (0 to 1). */
export function lengthCredit(band: LengthBand): { weight: number; credit: number } {
  const first = bandSummary(LENGTH_BANDS[0]).points;
  const last = bandSummary(LENGTH_BANDS[LENGTH_BANDS.length - 1]).points;
  const here = bandSummary(band).points;
  const weight = Math.max(last - first, 0);
  const credit = weight > 0 ? Math.min(1, Math.max(0, (here - first) / weight)) : 1;
  return { weight, credit };
}

export function computeScore(input: ScoreInput): Score {
  const length = lengthCredit(input.band);
  const raw: Omit<ScorePart, "max" | "earned">[] = [
    { id: "length", label: "Page length", weight: length.weight, credit: length.credit, source: "length_curve.json, rise of the pooled median influence percentile from the shortest band to the longest" },
  ];
  for (const key of ["definition", "comparison"] as FormatKey[]) {
    const effect = formatEffect(key);
    if (effect.direction !== "positive") continue;
    raw.push({ id: key, label: effect.label, weight: effect.estimate, credit: input.formats[key] ? 1 : 0, source: "format_effects.json, linear model coefficient in percentile points" });
  }
  const total = raw.reduce((a, p) => a + p.weight, 0);
  const parts: ScorePart[] = raw.map((p) => ({ ...p, max: Math.round((100 * p.weight) / total), earned: Math.round((100 * p.weight * p.credit) / total) }));
  const gated = input.issues.some((i) => i.found && i.severity === "blocker");
  const value = gated ? 0 : Math.min(100, Math.round(parts.reduce((a, p) => a + (100 * p.weight * p.credit) / total, 0)));
  const note = gated
    ? "0 because a blocker keeps AI crawlers from reading or indexing the page. Fix it first; the data-backed part is shown below."
    : `${value} of 100 of what the top sources measurably do. Weights are the measured effects: length ${parts[0].max}, the rest the formats with a positive effect.`;
  return { value, gated, parts, note };
}
