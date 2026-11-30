/**
 * The AI answers category of the readiness score (ADR 0027, which supersedes
 * ADR 0023). Every point here traces to a measured effect:
 * - Page length weighs the rise of the pooled length curve from the shortest
 *   band to the band where the curve flattens (length_curve.json). Credit is
 *   continuous: the page's word count is placed on the curve by interpolating
 *   between the control points, one per band, in log words; full credit from
 *   the plateau band.
 * - A definition and a comparison weigh their linear-model coefficients
 *   (format_effects.json). Formats with a negative or non-significant effect
 *   carry no weight.
 * - A hard blocker (a page an AI crawler cannot read or index) sets the
 *   category to 0; the overall score (lib/audits.ts) applies the same gate.
 *
 * It is not a chance of being cited: the dataset only has cited pages and the
 * model explains about a fifth of the variation. It says how much of what the
 * top sources measurably do, this page does.
 */
import type { Issue } from "./blockers";
import { bandSummary, formatEffect, MIN_LENGTH_EFFECT_POINTS } from "./effects";
import { LENGTH_BANDS, lengthBand, type FormatKey, type LengthBand } from "./features";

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
  /** One line of evidence for the audit list. */
  evidence: string;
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
  wordCount: number;
  formats: Partial<Record<FormatKey, boolean>>;
  issues: Pick<Issue, "severity" | "found">[];
}

/**
 * The band where the length curve flattens: the first band whose step to the
 * next one is under MIN_LENGTH_EFFECT_POINTS (ADR 0012). Full length credit
 * starts there, because the data stops asking for more words there. With the
 * current curve that is 2k-5k, which matches the length finding.
 */
export function plateauBand(): LengthBand {
  for (let i = 0; i < LENGTH_BANDS.length - 1; i += 1) {
    if (bandSummary(LENGTH_BANDS[i + 1]).points - bandSummary(LENGTH_BANDS[i]).points < MIN_LENGTH_EFFECT_POINTS) return LENGTH_BANDS[i];
  }
  return LENGTH_BANDS[LENGTH_BANDS.length - 1];
}

/**
 * The control points of the length audit: one per band, at the band's
 * geometric centre in words (the open-ended bands use 50 and 7,071), with the
 * band's mean median influence percentile. The plateau band's point sits at
 * its lower edge instead, so full credit starts where the curve flattens
 * (2,000 words today), as the length finding and ADR 0023 said. Published on
 * the methodology page.
 */
export const BAND_CENTRE_WORDS: Record<LengthBand, number> = { "<100": 50, "100-500": 224, "500-1k": 707, "1k-2k": 1414, "2k-5k": 3162, "5k+": 7071 };
export const BAND_LOWER_WORDS: Record<LengthBand, number> = { "<100": 1, "100-500": 100, "500-1k": 500, "1k-2k": 1000, "2k-5k": 2000, "5k+": 5000 };

export interface LengthControlPoint {
  band: LengthBand;
  words: number;
  points: number;
  /** Credit at this control point, 0 to 1. */
  credit: number;
}

export function lengthControlPoints(): LengthControlPoint[] {
  const plateau = plateauBand();
  const first = bandSummary(LENGTH_BANDS[0]).points;
  const top = bandSummary(plateau).points;
  const rise = Math.max(top - first, 0);
  let past = false;
  return LENGTH_BANDS.map((band) => {
    const points = bandSummary(band).points;
    const credit = past ? 1 : rise > 0 ? Math.min(1, Math.max(0, (points - first) / rise)) : 1;
    const atPlateau = band === plateau;
    if (atPlateau) past = true;
    return { band, words: atPlateau ? BAND_LOWER_WORDS[band] : BAND_CENTRE_WORDS[band], points, credit };
  });
}

/** The rise of the pooled length curve up to the plateau, and where a band sits on it (0 to 1). Kept for the site overview's wording. */
export function lengthCredit(band: LengthBand): { weight: number; credit: number; plateau: LengthBand } {
  const plateau = plateauBand();
  const first = bandSummary(LENGTH_BANDS[0]).points;
  const top = bandSummary(plateau).points;
  const weight = Math.max(top - first, 0);
  const credit = lengthControlPoints().find((c) => c.band === band)?.credit ?? 0;
  return { weight, credit, plateau };
}

/**
 * Continuous length credit: the word count placed on the curve by linear
 * interpolation between control points in log words. Below the first centre
 * the credit is the first point's (0); from the plateau's centre on it is 1.
 */
export function lengthCreditForWords(wordCount: number): { weight: number; credit: number; plateau: LengthBand; band: LengthBand } {
  const points = lengthControlPoints();
  const plateau = plateauBand();
  const first = bandSummary(LENGTH_BANDS[0]).points;
  const top = bandSummary(plateau).points;
  const weight = Math.max(top - first, 0);
  const band = lengthBand(Math.max(0, wordCount));
  const w = Math.max(1, wordCount);
  let credit: number;
  if (w <= points[0].words) credit = points[0].credit;
  else {
    credit = 1;
    for (let i = 0; i < points.length - 1; i += 1) {
      const a = points[i];
      const b = points[i + 1];
      if (w >= a.words && w <= b.words) {
        const t = (Math.log(w) - Math.log(a.words)) / (Math.log(b.words) - Math.log(a.words));
        credit = a.credit + t * (b.credit - a.credit);
        break;
      }
    }
  }
  return { weight, credit: Math.min(1, Math.max(0, credit)), plateau, band };
}

export function computeScore(input: ScoreInput): Score {
  const length = lengthCreditForWords(input.wordCount);
  const raw: Omit<ScorePart, "max" | "earned">[] = [
    {
      id: "length",
      label: "Page length",
      weight: length.weight,
      credit: length.credit,
      source: `the length curve: the rise of the pooled median influence percentile from the shortest band to ${length.plateau} words, where the curve flattens`,
      evidence: `${input.wordCount.toLocaleString("en-US")} words, ${Math.round(length.credit * 100)}% of the way up the curve; full credit from ${length.plateau} words.`,
    },
  ];
  for (const key of ["definition", "comparison"] as FormatKey[]) {
    const effect = formatEffect(key);
    if (effect.direction !== "positive") continue;
    raw.push({
      id: key,
      label: effect.label,
      weight: effect.estimate,
      credit: input.formats[key] ? 1 : 0,
      source: "the format effects model: the linear model coefficient in percentile points",
      evidence: input.formats[key] ? `${effect.label} found.` : `No ${effect.label.toLowerCase()} found; worth ${effect.estimate.toFixed(1)} percentile points at a fixed length.`,
    });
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
