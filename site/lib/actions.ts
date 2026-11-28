/**
 * Action points (ADR 0012). An action is shown only when both hold:
 *   a) the page is outside the top-source range for the metric, and
 *   b) the metric has a measured effect in our data (lib/effects.ts).
 *
 * Today that means page length (length_curve.json) and the content formats
 * with a positive, significant coefficient (format_effects.json). Formats
 * with a negative or non-significant effect are never recommended. Metrics
 * without an exported effect never become actions.
 *
 * This module has no JSON import of its own besides the effects, so the
 * results page can run the same rules on a saved snapshot in the browser.
 */
import { FORMAT_LABELS, formatEffect, lengthEffect, type MeasuredEffect } from "./effects";
import { FORMAT_KEYS, lengthBand, type FormatKey, type LengthBand } from "./features";

export interface Quartiles {
  p25: number;
  p50: number;
  p75: number;
}

/** The slice of a benchmark group the action rules need. */
export interface GroupProfile {
  length_band: LengthBand;
  industry: string;
  n_top: number;
  n_rest: number;
  word_count: Quartiles | null;
  /** Share of top sources with each format. */
  formats: Record<FormatKey, number>;
  /**
   * The next length band up, with its top sources' word count quartiles. The
   * length effect in length_curve.json is the step between bands, so the
   * length check compares the page with the band above it. Null for 5k+.
   */
  next_band: { length_band: LengthBand; word_count: Quartiles; n_top: number } | null;
}

/** The slice of a page the action rules need. Also what a history snapshot keeps. */
export interface PageSummary {
  word_count: number;
  formats: Record<FormatKey, boolean>;
}

export interface ActionPoint {
  id: string;
  kind: "length" | "format";
  /** Short imperative, e.g. "Add a direct comparison". */
  title: string;
  /** What to change, in plain words. */
  change: string;
  current: { value: number; label: string };
  target: { low: number; high: number; label: string };
  effect: MeasuredEffect;
  /** Size of the measured effect in percentile points. Sort key. */
  priority: number;
  /** Pages behind the target range. */
  n: number;
}

/** Formats most top sources lack are still fine to suggest, but below this share the target is meaningless. */
const MIN_TOP_SHARE = 0.1;

const FORMAT_CHANGE: Record<FormatKey, string> = {
  numbers: "Add specific figures: a percentage, a price, a year.",
  definition: 'Define the main thing in one sentence, like "X is a ..." or "X refers to ...".',
  howto: 'Lay out the steps in order ("Step 1", "first ..., then ...").',
  comparison: 'Compare the options directly, like "X vs Y", "compared to" or "the difference between".',
  qa_format: "Start sections with the question they answer.",
};

function words(n: number): string {
  return `${Math.round(n).toLocaleString("en-US")} words`;
}

function pct(rate: number): string {
  return `${Math.round(rate * 100)}%`;
}

export function buildActions(page: PageSummary, group: GroupProfile): ActionPoint[] {
  const out: ActionPoint[] = [];

  // Length. The curve measures the step from one band to the next, so the
  // check looks one band up: the page fails when it sits below the middle
  // half of top sources in the next band and that band measured higher.
  // (An earlier version compared the page with its own band, which by
  // construction almost never fired. Fixed 2026-11-28, see ADR 0012.)
  const next = group.next_band;
  if (next) {
    const current = lengthBand(page.word_count);
    const effect = lengthEffect(current, next.length_band);
    const top = next.word_count;
    if (effect.direction === "positive" && page.word_count < top.p25) {
      out.push({
        id: "length",
        kind: "length",
        title: "Make the page longer",
        change: `Top sources of ${next.length_band} words in this industry run ${words(top.p25)} to ${words(top.p75)}. Add the parts a reader would still need: more detail, examples, the edge cases. Pages over 2,000 words gained little more.`,
        current: { value: page.word_count, label: words(page.word_count) },
        target: { low: top.p25, high: top.p75, label: `${words(top.p25)} to ${words(top.p75)}` },
        effect,
        priority: effect.estimate,
        n: next.n_top,
      });
    }
  }

  // Formats: missing, positive and significant effect, and enough top sources have it for a target to mean something.
  for (const key of FORMAT_KEYS) {
    if (page.formats[key]) continue;
    const effect = formatEffect(key);
    if (effect.direction !== "positive") continue;
    const share = group.formats[key] ?? 0;
    if (share < MIN_TOP_SHARE) continue;
    out.push({
      id: `format-${key}`,
      kind: "format",
      title: `Add a ${FORMAT_LABELS[key].toLowerCase()}`,
      change: FORMAT_CHANGE[key],
      current: { value: 0, label: "Not found" },
      target: { low: 1, high: 1, label: `${pct(share)} of top sources at this length have one` },
      effect,
      priority: effect.estimate,
      n: group.n_top,
    });
  }

  return out.sort((a, b) => b.priority - a.priority);
}

/** Status of a previous action after a re-check. */
export type ActionStatus = "done" | "improved" | "no_change";

export function actionStatus(previous: ActionPoint, now: PageSummary, currentActions: ActionPoint[]): ActionStatus {
  const still = currentActions.find((a) => a.id === previous.id);
  if (!still) return "done";
  if (previous.kind === "length") {
    const before = previous.current.value;
    const after = now.word_count;
    const target = previous.target;
    const distBefore = before < target.low ? target.low - before : before - target.high;
    const distAfter = after < target.low ? target.low - after : after > target.high ? after - target.high : 0;
    return distAfter < distBefore ? "improved" : "no_change";
  }
  return "no_change";
}
