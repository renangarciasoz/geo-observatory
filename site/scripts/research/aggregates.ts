/**
 * The research aggregates (data/public/README.md has the method for each).
 * Pure functions over parsed rows, so the tests can run them on a fixture.
 *
 * Rules applied throughout:
 * - groups with fewer than MIN_GROUP rows are suppressed and listed as such
 * - influence is compared as the within-platform percentile (ADR 0001)
 * - the influence score's own components are never used as features (ADR 0002)
 * - every rate, median or difference carries a bootstrap 95% CI, fixed seed
 * - outputs hold counts and statistics only: no URLs, domains or text
 */
import { bool, num, type Row } from "./csv.ts";
import {
  BOOT,
  bootstrap,
  bootstrapDiff,
  bootstrapRatio,
  bootstrapSpearman,
  logit,
  MIN_GROUP,
  mean,
  median,
  ols,
  quantile,
  rate,
  round,
  roundEstimate,
  SEED,
  type Estimate,
} from "./stats.ts";

export const PLATFORMS = ["chatgpt", "google", "perplexity"] as const;
export const LENGTH_BANDS = ["<100", "100-500", "500-1k", "1k-2k", "2k-5k", "5k+"] as const;
export const FORMATS = { numbers: "cit_has_numbers", definition: "cit_has_definition", howto: "cit_has_howto", comparison: "cit_has_comparison", qa_format: "cit_has_qa_format" } as const;

const INDUSTRIES = ["commerce", "finance", "healthcare", "local", "news", "technology"];

export interface Suppressed {
  group: string;
  n: number;
}

function pct(e: Estimate): Estimate {
  return roundEstimate({ value: e.value * 100, lo: e.lo * 100, hi: e.hi * 100 }, 1);
}

function withContent(rows: Row[]): Row[] {
  return rows.filter((r) => bool(r, "has_content") === true);
}

function values(rows: Row[], key: string): number[] {
  const out: number[] = [];
  for (const r of rows) {
    const v = num(r, key);
    if (v !== null) out.push(v);
  }
  return out;
}

function flags(rows: Row[], key: string): boolean[] {
  const out: boolean[] = [];
  for (const r of rows) {
    const v = bool(r, key);
    if (v !== null) out.push(v);
  }
  return out;
}

function groupBy(rows: Row[], key: string): Map<string, Row[]> {
  const map = new Map<string, Row[]>();
  for (const r of rows) {
    const k = r[key] ?? "";
    if (!map.has(k)) map.set(k, []);
    map.get(k)!.push(r);
  }
  return map;
}

function distinct(rows: Row[], key: string): number {
  return new Set(rows.map((r) => r[key])).size;
}

/** 1. Question type x platform. */
export function questionTypes(rows: Row[]) {
  const groups: Record<string, unknown>[] = [];
  const suppressed: Suppressed[] = [];
  const byType = groupBy(rows, "question_type");
  for (const [qt, typeRows] of byType) {
    for (const platform of ["all", ...PLATFORMS]) {
      const g = platform === "all" ? typeRows : typeRows.filter((r) => r.platform === platform);
      if (g.length < MIN_GROUP) {
        suppressed.push({ group: `${qt}/${platform}`, n: g.length });
        continue;
      }
      const answers = distinct(g, "record_id");
      const content = withContent(g);
      const top = content.filter((r) => bool(r, "is_top_source") === true);
      const rest = content.filter((r) => bool(r, "is_top_source") === false);
      const diff = (key: string) => (top.length >= MIN_GROUP && rest.length >= MIN_GROUP ? roundEstimate(bootstrapDiff(values(top, key), values(rest, key), median), 2) : null);
      groups.push({
        question_type: qt,
        platform,
        citations: g.length,
        answers,
        sources_per_answer: round(g.length / answers, 2),
        median_influence_pct: pct(bootstrap(values(g, "influence_pct"), median)),
        top_source_rate: pct(rate(flags(content, "is_top_source"))),
        top_vs_rest: {
          n_top: top.length,
          n_rest: rest.length,
          words: diff("cit_word_count"),
          headings_per_1k: diff("headings_per_1k"),
          n_formats: diff("n_formats"),
          title_question_match: diff("title_question_match"),
        },
      });
    }
  }
  return { groups, suppressed };
}

/** 2. Domain type x platform. */
export function domainTypes(rows: Row[]) {
  const groups: Record<string, unknown>[] = [];
  const suppressed: Suppressed[] = [];
  const byType = groupBy(rows, "domain_type");
  for (const [dt, typeRows] of byType) {
    for (const platform of ["all", ...PLATFORMS]) {
      const g = platform === "all" ? typeRows : typeRows.filter((r) => r.platform === platform);
      const base = platform === "all" ? rows.length : rows.filter((r) => r.platform === platform).length;
      if (g.length < MIN_GROUP) {
        suppressed.push({ group: `${dt}/${platform}`, n: g.length });
        continue;
      }
      const content = withContent(g);
      groups.push({
        domain_type: dt,
        platform,
        citations: g.length,
        share_of_citations: pct({ value: g.length / base, lo: NaN, hi: NaN }),
        top_source_rate: content.length >= MIN_GROUP ? pct(rate(flags(content, "is_top_source"))) : null,
        median_influence_pct: pct(bootstrap(values(g, "influence_pct"), median)),
        unreadable_share: pct(rate(g.map((r) => bool(r, "has_content") !== true))),
        n_with_content: content.length,
      });
    }
  }
  return { groups, suppressed };
}

/** 3. Industries. */
export function industries(rows: Row[]) {
  const groups: Record<string, unknown>[] = [];
  const suppressed: Suppressed[] = [];
  const labelled = rows.filter((r) => INDUSTRIES.includes(r.category));
  for (const category of ["all", ...INDUSTRIES]) {
    const g = category === "all" ? labelled : labelled.filter((r) => r.category === category);
    if (g.length < MIN_GROUP) {
      suppressed.push({ group: category, n: g.length });
      continue;
    }
    const content = withContent(g);
    const lifts: Record<string, unknown> = {};
    for (const [name, column] of Object.entries(FORMATS)) {
      const withF = content.filter((r) => bool(r, column) === true);
      const without = content.filter((r) => bool(r, column) === false);
      lifts[name] =
        withF.length >= MIN_GROUP && without.length >= MIN_GROUP
          ? { n_with: withF.length, n_without: without.length, lift: roundEstimate(bootstrapRatio(values(withF, "influence_pct"), values(without, "influence_pct"), median), 3) }
          : null;
    }
    groups.push({
      category,
      citations: g.length,
      answers: distinct(g, "record_id"),
      top_source_rate: pct(rate(flags(content, "is_top_source"))),
      median_words: roundEstimate(bootstrap(values(content, "cit_word_count"), median), 0),
      median_influence_pct: pct(bootstrap(values(g, "influence_pct"), median)),
      format_lift_pct: lifts,
      n_with_content: content.length,
    });
  }
  return { groups, suppressed, uncategorized: rows.length - labelled.length };
}

const STRUCTURE_METRICS = {
  headings_per_1k: "headings_per_1k",
  lists: "cit_list_count",
  tables: "cit_table_count",
  words_per_paragraph: "cit_avg_para_words",
  sentence_length: "cit_avg_sentence_length",
} as const;

/** 4. Structure vs influence, within length band. */
export function structure(rows: Row[]) {
  const content = withContent(rows);
  const metrics: Record<string, unknown>[] = [];
  const suppressed: Suppressed[] = [];
  for (const [name, column] of Object.entries(STRUCTURE_METRICS)) {
    const bands: Record<string, unknown>[] = [];
    let weighted = 0;
    let weight = 0;
    for (const band of LENGTH_BANDS) {
      const g = content.filter((r) => r.length_band === band && num(r, column) !== null && num(r, "influence_pct") !== null);
      if (g.length < MIN_GROUP) {
        suppressed.push({ group: `${name}/${band}`, n: g.length });
        continue;
      }
      const x = g.map((r) => num(r, column)!);
      const y = g.map((r) => num(r, "influence_pct")!);
      const rho = bootstrapSpearman(x, y, SEED, Math.min(BOOT, 400));
      const t1 = quantile(x, 1 / 3);
      const t2 = quantile(x, 2 / 3);
      const tertile = (lo: number, hi: number, label: string) => {
        const sel = g.filter((r) => {
          const v = num(r, column)!;
          return v >= lo && (hi === Infinity ? true : v < hi);
        });
        return sel.length >= MIN_GROUP ? { label, n: sel.length, median_influence_pct: pct(bootstrap(values(sel, "influence_pct"), median)) } : null;
      };
      bands.push({
        length_band: band,
        n: g.length,
        spearman: roundEstimate(rho, 3),
        tertiles: [tertile(-Infinity, t1, "low"), tertile(t1, t2, "mid"), tertile(t2, Infinity, "high")].filter(Boolean),
      });
      weighted += rho.value * g.length;
      weight += g.length;
    }
    metrics.push({ metric: name, column, within_band_spearman_weighted: round(weighted / weight, 3), bands });
  }
  return { metrics, suppressed, note: "Spearman rho between the metric and the influence percentile inside each length band, so page length cannot drive it. Tertiles split each band by the metric." };
}

/** 5. Unreadable pages: why a share of citations cannot be analysed from text. */
export function unreadable(rows: Row[]) {
  const reason = (r: Row): "readable" | "fetch_failed" | "video" | "empty" => {
    if (bool(r, "has_content") === true) return "readable";
    if (bool(r, "fetch_ok") === false) return "fetch_failed";
    if ((r.domain ?? "").includes("youtube.com")) return "video";
    return "empty";
  };
  const breakdown = (g: Row[]) => {
    const reasons = g.map(reason);
    const share = (key: string) => pct(rate(reasons.map((x) => x === key)));
    return { n: g.length, unreadable: pct(rate(reasons.map((x) => x !== "readable"))), fetch_failed: share("fetch_failed"), video: share("video"), empty: share("empty") };
  };
  const byPlatform = ["all", ...PLATFORMS].map((p) => ({ platform: p, ...breakdown(p === "all" ? rows : rows.filter((r) => r.platform === p)) }));
  const byDomainType: Record<string, unknown>[] = [];
  const suppressed: Suppressed[] = [];
  for (const [dt, g] of groupBy(rows, "domain_type")) {
    if (g.length < MIN_GROUP) {
      suppressed.push({ group: dt, n: g.length });
      continue;
    }
    byDomainType.push({ domain_type: dt, ...breakdown(g) });
  }
  byDomainType.sort((a, b) => (b.n as number) - (a.n as number));
  return { by_platform: byPlatform, by_domain_type: byDomainType, suppressed };
}

const TOP_FEATURES = {
  words: "cit_word_count",
  headings_per_1k: "headings_per_1k",
  n_formats: "n_formats",
  title_question_match: "title_question_match",
  info_density: "cit_info_density",
  links: "cit_link_count",
  lists: "cit_list_count",
  domain_rating: "domain_rating",
  path_depth: "path_depth",
} as const;

/** 6. The number one source vs the other cited pages, on non-leakage features only. */
export function topVsRest(rows: Row[]) {
  const content = withContent(rows);
  const perPlatform: Record<string, unknown>[] = [];
  for (const platform of ["all", ...PLATFORMS]) {
    const g = platform === "all" ? content : content.filter((r) => r.platform === platform);
    const top = g.filter((r) => bool(r, "is_top_source") === true);
    const rest = g.filter((r) => bool(r, "is_top_source") === false);
    if (top.length < MIN_GROUP || rest.length < MIN_GROUP) continue;
    const features: Record<string, unknown> = {};
    for (const [name, column] of Object.entries(TOP_FEATURES)) {
      const a = values(top, column);
      const b = values(rest, column);
      features[name] = { median_top: round(median(a), 3), median_rest: round(median(b), 3), diff: roundEstimate(bootstrapDiff(a, b, median), 3), n_top: a.length, n_rest: b.length };
    }
    for (const [name, column] of Object.entries(FORMATS)) {
      features[`has_${name}`] = { rate_top: pct(rate(flags(top, column))), rate_rest: pct(rate(flags(rest, column))) };
    }
    // Within the same answer: is the top source longer than the median of the others?
    const byAnswer = groupBy(g, "record_id");
    const longer: boolean[] = [];
    const moreFormats: boolean[] = [];
    for (const [, answerRows] of byAnswer) {
      const t = answerRows.find((r) => bool(r, "is_top_source") === true);
      const others = answerRows.filter((r) => bool(r, "is_top_source") === false);
      if (!t || others.length < 2) continue;
      const tw = num(t, "cit_word_count");
      const tf = num(t, "n_formats");
      if (tw !== null) longer.push(tw > median(values(others, "cit_word_count")));
      if (tf !== null) moreFormats.push(tf > median(values(others, "n_formats")));
    }
    perPlatform.push({
      platform,
      n_top: top.length,
      n_rest: rest.length,
      features,
      within_answer: {
        answers: longer.length,
        top_is_longer_than_median_of_rest: pct(rate(longer)),
        top_has_more_formats_than_median_of_rest: pct(rate(moreFormats)),
      },
    });
  }
  return { groups: perPlatform, note: "Pages with text only. Features are the ones the checker can measure; influence score components are excluded (ADR 0002)." };
}

/** Design matrix for the two models, same specification as analysis/class_project.R section 7. */
function designMatrix(rows: Row[]) {
  const usable = rows.filter(
    (r) =>
      bool(r, "has_content") === true &&
      num(r, "influence_pct") !== null &&
      num(r, "log_words") !== null &&
      num(r, "domain_rating") !== null &&
      num(r, "headings_per_1k") !== null &&
      bool(r, "is_top_source") !== null,
  );
  const levels = (key: string) => Array.from(new Set(usable.map((r) => r[key]))).sort((a, b) => a.localeCompare(b, "en"));
  const platformLevels = levels("platform");
  const categoryLevels = levels("category");
  const domainLevels = levels("domain_type");
  const terms = [
    "(Intercept)",
    "log_words",
    "domain_rating",
    "headings_per_1k",
    "cit_has_numbers",
    "cit_has_definition",
    "cit_has_howto",
    "cit_has_comparison",
    "cit_has_qa_format",
    ...platformLevels.slice(1).map((l) => `platform:${l}`),
    ...categoryLevels.slice(1).map((l) => `category:${l}`),
    ...domainLevels.slice(1).map((l) => `domain_type:${l}`),
  ];
  const X = usable.map((r) => [
    1,
    num(r, "log_words")!,
    num(r, "domain_rating")!,
    num(r, "headings_per_1k")!,
    bool(r, "cit_has_numbers") ? 1 : 0,
    bool(r, "cit_has_definition") ? 1 : 0,
    bool(r, "cit_has_howto") ? 1 : 0,
    bool(r, "cit_has_comparison") ? 1 : 0,
    bool(r, "cit_has_qa_format") ? 1 : 0,
    ...platformLevels.slice(1).map((l) => (r.platform === l ? 1 : 0)),
    ...categoryLevels.slice(1).map((l) => (r.category === l ? 1 : 0)),
    ...domainLevels.slice(1).map((l) => (r.domain_type === l ? 1 : 0)),
  ]);
  return { usable, X, terms, reference: { platform: platformLevels[0], category: categoryLevels[0], domain_type: domainLevels[0] } };
}

/** 7. The linear and logistic models, refit with the same specification as the R analysis. */
export function modelSummary(rows: Row[]) {
  const { usable, X, terms, reference } = designMatrix(rows);
  const yPct = usable.map((r) => num(r, "influence_pct")! * 100);
  const lm = ols(X, yPct, terms);
  const yTop = usable.map((r) => (bool(r, "is_top_source") ? 1 : 0));
  const glm = logit(X, yTop, terms);
  const baseRate = mean(yTop);
  let tp = 0;
  let fp = 0;
  let fn = 0;
  let tn = 0;
  glm.fitted.forEach((p, i) => {
    const pred = p >= baseRate;
    if (pred && yTop[i] === 1) tp += 1;
    else if (pred && yTop[i] === 0) fp += 1;
    else if (!pred && yTop[i] === 1) fn += 1;
    else tn += 1;
  });
  const fmt = (c: { term: string; estimate: number; se: number; lo: number; hi: number; p: number }, digits: number) => ({
    term: c.term,
    estimate: round(c.estimate, digits),
    se: round(c.se, digits),
    lo: round(c.lo, digits),
    hi: round(c.hi, digits),
    p: round(c.p, 4),
  });
  return {
    specification: {
      formula: "log_words + domain_rating + headings_per_1k + cit_has_numbers + cit_has_definition + cit_has_howto + cit_has_comparison + cit_has_qa_format + platform + category + domain_type",
      rows: "pages with text and a Domain Rating, headings_per_1k not NA (100+ words)",
      reference_levels: reference,
      note: "Same predictors as analysis/class_project.R section 7, refit here in TypeScript (OLS and IRLS). Influence percentile is in points (0 to 100). Reference levels are alphabetical, as in R.",
    },
    n: lm.n,
    linear: { response: "influence_pct (points)", r2: round(lm.r2, 3), adj_r2: round(lm.adjR2, 3), coefficients: lm.coefficients.map((c) => fmt(c, 3)) },
    logistic: {
      response: "is_top_source",
      base_rate: round(baseRate, 4),
      null_deviance: round(glm.nullDeviance, 1),
      deviance: round(glm.deviance, 1),
      threshold: "base rate",
      accuracy: round((tp + tn) / usable.length, 3),
      sensitivity: round(tp / (tp + fn), 3),
      precision: round(tp / (tp + fp), 3),
      confusion: { tp, fp, fn, tn },
      coefficients: glm.coefficients.map((c) => ({ ...fmt(c, 4), odds_ratio: round(Math.exp(c.estimate), 3) })),
    },
  };
}

/** 8. Dataset at a glance, for the home page. Counts only. */
export function overview(rows: Row[]) {
  const content = withContent(rows);
  return {
    citations: rows.length,
    answers: distinct(rows, "record_id"),
    questions: distinct(rows, "question"),
    platforms: PLATFORMS.length,
    domains: distinct(rows, "domain"),
    domain_types: distinct(rows, "domain_type"),
    industries: INDUSTRIES.length,
    with_content: content.length,
    with_content_share: pct({ value: content.length / rows.length, lo: NaN, hi: NaN }),
    top_sources: content.filter((r) => bool(r, "is_top_source") === true).length,
    median_words_with_content: round(median(values(content, "cit_word_count")), 0),
    length_bands: LENGTH_BANDS,
  };
}
