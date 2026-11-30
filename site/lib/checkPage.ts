/**
 * The whole page check in one function, shared by /api/check and /api/site:
 * fetch, blockers, features, comparison, checklist. Returns a CheckResult or
 * throws a FetchError. Nothing is stored (ADR 0005).
 */
import { a11yReport, type AgentsContext } from "./a11y";
import { fetchProbes, type ProbeResult } from "./a11y/probes";
import { computeAudits } from "./audits";
import { httpIssue, runBlockers, type Issue } from "./blockers";
import { buildChecklist } from "./checklist";
import type { CheckResult, CheckWarning } from "./checkTypes";
import { compare } from "./compare";
import { draftToDocument } from "./draft";
import { extractPage } from "./extract";
import { deriveFeatures, formatFlags } from "./features";
import { blockerDoc } from "./pageDoc";
import { pageKind } from "./pageKinds";
import { FetchError, fetchPage, fetchText, looksLikeChallenge, type FetchedText } from "./safeFetch";
import { computeScore } from "./score";
import { crawlCandidates, extractLinks } from "./site";

export const CANNOT_MEASURE = [
  "Domain Rating or backlinks. There is no free API for it, and the data says it doesn't raise influence anyway.",
  "The actual AI answer, so there is no influence score for your page. We compare features, not outcomes.",
  "Video, images, and anything JavaScript renders after load. The dataset's score is text-based.",
];

export interface SiteFiles {
  robots: FetchedText | null;
  llms: FetchedText | null;
}

/** robots.txt and llms.txt for a host, fetched once per check or once per site. Failures become null. */
export async function fetchSiteFiles(origin: URL, fresh = false): Promise<SiteFiles> {
  const [robots, llms] = await Promise.allSettled([
    fetchText(new URL("/robots.txt", origin), { fresh }),
    fetchText(new URL("/llms.txt", origin), { fresh }),
  ]);
  return {
    robots: robots.status === "fulfilled" ? robots.value : null,
    llms: llms.status === "fulfilled" ? llms.value : null,
  };
}

export interface CheckPageOptions {
  question: string;
  industry: string;
  fresh: boolean;
  /** Already fetched robots.txt and llms.txt for this host (site mode). */
  siteFiles?: SiteFiles;
  /** Site run (ADR 0015): also return the page's same-site links so the browser can follow them. */
  withLinks?: boolean;
}

/** Links per page handed to a site run. Enough for any navigation; a sitemap carries the rest. */
export const MAX_LINKS = 300;

export class PageCheckError extends Error {
  fetchError: FetchError;
  issues: Issue[];
  constructor(fetchError: FetchError, issues: Issue[]) {
    super(fetchError.message);
    this.fetchError = fetchError;
    this.issues = issues;
  }
}

export async function checkUrl(target: URL, options: CheckPageOptions): Promise<CheckResult> {
  let page;
  try {
    page = await fetchPage(target, { fresh: options.fresh });
  } catch (err) {
    const fe = err as FetchError;
    const issues = fe.code === "http_error" && fe.status ? [httpIssue(fe.status, fe.hops, fe.hops.length ? "the redirect target" : target.toString())] : [];
    throw new PageCheckError(fe, issues);
  }
  if (looksLikeChallenge(page.html)) {
    const fe = new FetchError("http_error", "This site blocked our crawler.", page.status, page.hops);
    throw new PageCheckError(fe, [httpIssue(403, page.hops, page.finalUrl)]);
  }
  // robots.txt, llms.txt and the Declare probes (docs/accessibility.md): fixed paths on the same host, inside this one check.
  const [files, probes] = await Promise.all([options.siteFiles ?? fetchSiteFiles(new URL(page.finalUrl), options.fresh), fetchProbes(new URL(page.finalUrl), options.fresh)]);
  const doc = blockerDoc(page.html);
  const issues = runBlockers({
    url: target.toString(),
    finalUrl: page.finalUrl,
    status: page.status,
    hops: page.hops,
    xRobotsTag: page.headers["x-robots-tag"],
    html: page.html,
    doc,
    robots: files.robots ? { status: files.robots.status, text: files.robots.text } : null,
  });
  const warnings: CheckWarning[] = [];
  if (page.truncated) warnings.push({ code: "truncated", message: "This page is over 3 MB. We measured the first 3 MB only." });
  if (page.redirects > 0) {
    warnings.push({ code: "redirected", message: `The link redirected ${page.redirects} time${page.redirects > 1 ? "s" : ""}. We measured the final page.` });
  }
  const result = assemble({
    mode: "url",
    html: page.html,
    url: target.toString(),
    finalUrl: page.finalUrl,
    fetch: { status: page.status, elapsedMs: page.elapsedMs, bytes: page.bytes, redirects: page.redirects, fresh: options.fresh },
    issues,
    llmsTxt: files.llms ? files.llms.status >= 200 && files.llms.status < 300 && files.llms.text.trim().length > 0 : null,
    warnings,
    question: options.question,
    industry: options.industry,
    agents: {
      mode: "url",
      finalUrl: page.finalUrl,
      issues,
      robots: files.robots ? { status: files.robots.status, text: files.robots.text } : null,
      llms: files.llms ? { status: files.llms.status, text: files.llms.text } : null,
      linkHeader: page.headers.link,
      probes,
      basis: "html",
    },
  });
  if (options.withLinks) result.links = crawlCandidates(extractLinks(page.html, page.finalUrl), target.hostname).slice(0, MAX_LINKS);
  return result;
}

export interface DraftOptions {
  /** What the pasted HTML is: the server HTML, or a DOM saved after JavaScript (the command line tool's rendered mode). */
  basis?: "html" | "rendered-html";
}

export function checkDraft(draft: string, title: string, question: string, industry: string, draftOptions: DraftOptions = {}): CheckResult {
  const html = draftToDocument(draft, title || "Draft");
  const doc = blockerDoc(html);
  const issues = runBlockers({
    url: "",
    finalUrl: "draft",
    status: 200,
    hops: [],
    xRobotsTag: null,
    html,
    doc,
    robots: null,
  });
  return assemble({
    mode: "draft",
    html,
    url: "",
    finalUrl: "",
    fetch: { status: 0, elapsedMs: 0, bytes: Buffer.byteLength(draft, "utf8"), redirects: 0, fresh: false },
    issues,
    llmsTxt: null,
    warnings: [{ code: "draft", message: "This is a pasted draft. Published pages can differ once templates, navigation and scripts are added. robots.txt and llms.txt were not checked." }],
    question,
    industry,
    agents: { mode: "draft", finalUrl: "", issues, robots: null, llms: null, linkHeader: null, probes: [] as ProbeResult[], basis: draftOptions.basis ?? "html" },
  });
}

interface AssembleInput {
  mode: CheckResult["mode"];
  html: string;
  url: string;
  finalUrl: string;
  fetch: Omit<CheckResult["fetch"], "title">;
  issues: Issue[];
  llmsTxt: boolean | null;
  warnings: CheckWarning[];
  question: string;
  industry: string;
  agents: AgentsContext;
}

function assemble(a: AssembleInput): CheckResult {
  const extracted = extractPage(a.html, a.finalUrl || "draft://local", a.question);
  const derived = deriveFeatures(extracted.features);
  const comparison = compare(extracted.features, derived, a.industry, a.question.length > 0);
  const flags = formatFlags(extracted.features);
  const checklist = buildChecklist(a.issues, comparison.actions, flags);
  const score = computeScore({ wordCount: extracted.features.word_count, formats: flags, issues: a.issues });
  // People and Agents checks (ADR 0024): the same server HTML, their own report; since ADR 0027 they are two of the four score categories.
  const a11y = a11yReport(a.html, a.agents);
  const kind = a.mode === "url" ? pageKind(a.finalUrl || a.url).kind : "content";
  const overall = computeAudits({ wordCount: extracted.features.word_count, formats: flags, issues: a.issues, a11y, kind });
  const warnings = [...a.warnings];
  if (extracted.looksJsRendered) {
    warnings.push({ code: "js_rendered", message: "Most of this page is rendered by JavaScript. We measured what a plain crawler sees, which is close to what the dataset saw." });
  }
  if (extracted.features.word_count < 100) {
    warnings.push({ code: "short", message: "Under 100 words. Some metrics, like headings per 1,000 words, aren't computed for pages this short." });
  }
  if (extracted.features.language === "zh") {
    warnings.push({ code: "language", message: "This page is mostly Chinese. The dataset is English only, so the comparison is weaker and the format checks may miss." });
  }
  if (!extracted.title && a.question) warnings.push({ code: "no_title", message: "No title found on the page, so title match can't be measured." });
  if (comparison.group.fallback) {
    warnings.push({ code: "fallback_group", message: `Too few top sources in ${a.industry} at this length, so the comparison uses all industries.` });
  }
  if (!extracted.usedReadability && a.mode === "url") {
    warnings.push({ code: "no_article", message: "We couldn't find a main content block, so the whole page was measured." });
  }
  return {
    ok: true,
    mode: a.mode,
    checkedAt: new Date().toISOString(),
    input: { url: a.url, finalUrl: a.finalUrl, question: a.question, industry: a.industry },
    fetch: { ...a.fetch, title: extracted.title },
    warnings,
    issues: a.issues,
    checklist,
    score,
    overall,
    features: extracted.features,
    derived,
    signals: { ...extracted.signals, llms_txt: a.llmsTxt },
    comparison,
    cannotMeasure: CANNOT_MEASURE,
    a11y,
  };
}
