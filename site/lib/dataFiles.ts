/**
 * The public JSON files, one line each, for the Dataset markup, the
 * methodology page and the developers card. Method per file: data/public/README.md.
 */
export interface DataFileInfo {
  name: string;
  what: string;
  /** "r" came out of the student's R analysis; "research" out of site/scripts/research. */
  origin: "r" | "research" | "benchmarks";
}

export const DATA_FILES: DataFileInfo[] = [
  { name: "platform_summary", what: "Answers, citations, sources per answer and median influence per platform", origin: "r" },
  { name: "dr_correlation", what: "Correlation between Domain Rating and influence percentile, within platform", origin: "r" },
  { name: "length_curve", what: "Median influence percentile by page length band, per platform", origin: "r" },
  { name: "format_effects", what: "Linear model effect of each content format on influence percentile, with 95% CIs", origin: "r" },
  { name: "industry_format_lift", what: "Raw lift in median influence from each format, by industry", origin: "r" },
  { name: "page_types", what: "Three page types from k-means on length, structure, authority and formats", origin: "r" },
  { name: "benchmarks", what: "Top-source quartiles per length band and industry, used by the checker", origin: "benchmarks" },
  { name: "question_types", what: "Influence and sources per answer by question type, with bootstrap CIs", origin: "research" },
  { name: "domain_types", what: "Share of citations and top-source rate by domain type, with bootstrap CIs", origin: "research" },
  { name: "industries", what: "Format lift and length by industry, with bootstrap CIs", origin: "research" },
  { name: "structure", what: "Within-band correlation of structure metrics with influence", origin: "research" },
  { name: "unreadable", what: "Share of cited pages with no usable text, by platform and domain type", origin: "research" },
  { name: "top_vs_rest", what: "The number one source against the other cited pages of the same answer", origin: "research" },
  { name: "model_summary", what: "Refit of the linear and logistic models: coefficients, R squared, accuracy", origin: "research" },
  { name: "dataset_overview", what: "Row counts, answers, questions, domains and length bands after cleaning", origin: "research" },
];

export const VARIABLES_MEASURED = [
  "influence score (0 to 1) and influence percentile within platform",
  "word count and length band",
  "headings per 1,000 words",
  "paragraph, list, table, image and link counts",
  "content formats: numbers, definition, how-to, comparison, Q&A",
  "title to question match",
  "Domain Rating (0 to 100)",
  "platform, industry, question type, domain type",
];

export function dataFileUrl(name: string): string {
  return `/data/${name}.json`;
}
