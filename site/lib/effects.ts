/**
 * The measured effects the checker is allowed to cite (ADR 0012).
 *
 * Two sources, both in public/data:
 * - format_effects.json: linear model coefficients for the five content
 *   formats, in influence percentile points, with 95% confidence intervals.
 * - length_curve.json: median influence percentile per length band and
 *   platform. The length effect is the difference between two bands, averaged
 *   over the three platforms, with the number of pages behind it.
 *
 * Nothing else counts as an effect. Headings, tables, images, links and
 * paragraphs have no exported coefficient, so they never become actions.
 */
import formatEffectsJson from "@/public/data/format_effects.json";
import lengthCurveJson from "@/public/data/length_curve.json";
import { LENGTH_BANDS, type FormatKey, type LengthBand } from "./features";

interface FormatEffectRow {
  term: string;
  estimate: number;
  "conf.low": number;
  "conf.high": number;
  "p.value": number;
}

interface LengthCurveRow {
  platform: string;
  length_band: string;
  median_pct: number;
  pages: number;
}

const formatRows = formatEffectsJson as FormatEffectRow[];
const lengthRows = lengthCurveJson as LengthCurveRow[];

export type EffectDirection = "positive" | "negative" | "none";

export interface MeasuredEffect {
  key: FormatKey | "word_count";
  label: string;
  /** Influence percentile points. */
  estimate: number;
  ciLow: number | null;
  ciHigh: number | null;
  pValue: number | null;
  significant: boolean;
  direction: EffectDirection;
  /** Pages behind the number. */
  n: number;
  /** Where the number comes from, for the evidence line. */
  source: string;
  findingHref: string;
  findingLabel: string;
  /** One plain sentence. */
  summary: string;
}

const FORMAT_TERMS: Record<FormatKey, string> = {
  numbers: "numbers",
  definition: "definition",
  howto: "howto",
  comparison: "comparison",
  qa_format: "qa format",
};

export const FORMAT_LABELS: Record<FormatKey, string> = {
  numbers: "Numbers",
  definition: "Definition",
  howto: "How-to steps",
  comparison: "Comparison",
  qa_format: "Q&A format",
};

/** Pages in the linear model behind format_effects.json (analysis/class_project.R, section 7). */
export const MODEL_N = 11602;

function fmtPoints(v: number): string {
  return `${v > 0 ? "+" : ""}${v.toFixed(1)}`;
}

export function formatEffect(key: FormatKey): MeasuredEffect {
  const row = formatRows.find((r) => r.term === FORMAT_TERMS[key]);
  if (!row) throw new Error(`no effect for ${key} in format_effects.json`);
  const significant = row["conf.low"] > 0 || row["conf.high"] < 0;
  const direction: EffectDirection = !significant ? "none" : row.estimate > 0 ? "positive" : "negative";
  const label = FORMAT_LABELS[key];
  const ci = `95% CI ${fmtPoints(row["conf.low"])} to ${fmtPoints(row["conf.high"])}`;
  const summary =
    direction === "positive"
      ? `At the same page length, pages with a ${label.toLowerCase()} sat ${fmtPoints(row.estimate)} percentile points higher (${ci}).`
      : direction === "negative"
        ? `At the same page length, pages with ${label.toLowerCase()} sat ${fmtPoints(row.estimate)} percentile points lower (${ci}). Not something to add for its own sake.`
        : `No measurable effect at the same page length (${fmtPoints(row.estimate)} points, ${ci}, not significant).`;
  return {
    key,
    label,
    estimate: row.estimate,
    ciLow: row["conf.low"],
    ciHigh: row["conf.high"],
    pValue: row["p.value"],
    significant,
    direction,
    n: MODEL_N,
    source: "the format effects model: a linear model on influence percentile with length, structure, platform and industry held fixed",
    findingHref: "/posts/formats",
    findingLabel: "Formats",
    summary,
  };
}

export function allFormatEffects(): MeasuredEffect[] {
  return (Object.keys(FORMAT_TERMS) as FormatKey[]).map(formatEffect);
}

export interface BandSummary {
  band: LengthBand;
  /** Mean of the three platforms' median influence percentile, in points. */
  points: number;
  pages: number;
  perPlatform: { platform: string; points: number; pages: number }[];
}

export function bandSummary(band: LengthBand): BandSummary {
  const rows = lengthRows.filter((r) => r.length_band === band);
  const perPlatform = rows.map((r) => ({ platform: r.platform, points: r.median_pct * 100, pages: r.pages }));
  const points = perPlatform.length ? perPlatform.reduce((a, b) => a + b.points, 0) / perPlatform.length : 0;
  return { band, points, pages: perPlatform.reduce((a, b) => a + b.pages, 0), perPlatform };
}

/**
 * A band step under one percentile point counts as no effect. One point is
 * the resolution the curve is reported at, not a tuned weight; it is what
 * makes the 2k-5k to 5k+ step (+1.0 averaged over platforms, with ChatGPT
 * going down) read as flat, which is the finding on the length page.
 */
export const MIN_LENGTH_EFFECT_POINTS = 1;

/** The measured difference in median influence percentile between two length bands. */
export function lengthEffect(from: LengthBand, to: LengthBand): MeasuredEffect {
  const a = bandSummary(from);
  const b = bandSummary(to);
  const estimate = b.points - a.points;
  const direction: EffectDirection = Math.abs(estimate) < MIN_LENGTH_EFFECT_POINTS ? "none" : estimate > 0 ? "positive" : "negative";
  const summary =
    direction === "none"
      ? `Pages of ${to} words and ${from} words had about the same median influence percentile.`
      : `Pages of ${to} words had a median influence percentile ${fmtPoints(estimate)} points ${estimate > 0 ? "higher" : "lower"} than pages of ${from} words, averaged over the three platforms (${a.pages.toLocaleString("en-US")} and ${b.pages.toLocaleString("en-US")} pages).`;
  return {
    key: "word_count",
    label: "Page length",
    estimate,
    ciLow: null,
    ciHigh: null,
    pValue: null,
    significant: direction !== "none",
    direction,
    n: a.pages + b.pages,
    source: "the length curve: median influence percentile per length band and platform",
    findingHref: "/posts/length",
    findingLabel: "Length",
    summary,
  };
}

export function bandIndex(band: LengthBand): number {
  return LENGTH_BANDS.indexOf(band);
}
