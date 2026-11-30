/**
 * The one public table behind the readiness score (ADR 0027, docs/product.md):
 * the four categories with their weights in the overall score, and the
 * editorial weight of every audit that has no measured effect. Measured
 * audits (AI answers) weigh their measured effect and are not listed here;
 * their weights come from the data files at build time (lib/score.ts).
 *
 * The scheme follows Lighthouse: a category is a weighted average of its
 * audits, and the accessibility category weights audits by impact the way
 * Lighthouse weights axe rules (critical 10, serious 7, moderate 3, minor 1).
 * Sources: Lighthouse performance scoring (weighted average, colour bands)
 * and Lighthouse accessibility scoring (impact weights), both checked
 * 2026-11-30. Every weight here is a judgement, and the reason says why.
 */
import type { BlockerId } from "./blockers";

export type Evidence = "measured" | "standard" | "not_proven";

export const EVIDENCE_LABEL: Record<Evidence, string> = { measured: "Measured", standard: "Standard", not_proven: "Not proven" };

/** What each badge means, in one line, for the legend and the methodology. */
export const EVIDENCE_MEANING: Record<Evidence, string> = {
  measured: "A measured effect in the citation dataset; the weight is the effect.",
  standard: "WCAG, ARIA or a vendor's own documentation; the weight is editorial.",
  not_proven: "No standard requires it and nobody has measured it; the weight is editorial and small.",
};

export type CategoryId = "ai" | "crawl" | "people" | "agents";

export interface CategoryMeta {
  id: CategoryId;
  label: string;
  /** Share of the overall score. */
  weight: number;
  reason: string;
}

export const CATEGORIES: CategoryMeta[] = [
  { id: "ai", label: "AI answers", weight: 40, reason: "The only category with measured effects: length, a definition and a comparison, weighted by how much each moved the influence percentile in the dataset. It is the question this site exists to answer." },
  { id: "crawl", label: "Crawl & index", weight: 25, reason: "A page a crawler cannot fetch, read or index is cited by nothing, so a blocker here also sets AI answers to 0. The rules are vendor documentation, not measured effects." },
  { id: "people", label: "People", weight: 20, reason: "WCAG 2.2 is a published standard with testable criteria. No effect on citations or on agents was measured here, so it weighs less than the measured category." },
  { id: "agents", label: "Agents", weight: 15, reason: "Read is vendor documentation; Act is WCAG and ARIA read through an agent's eyes; Declare is drafts and conventions. Whether any of it changes what an agent achieves is not proven, so this category weighs least." },
];

export interface EditorialWeight {
  weight: number;
  reason: string;
}

export interface AuditSource {
  label: string;
  url: string;
  checked: string;
}

/** Crawl & index: the seven blocker rules. A found blocker sets the category to 0 whatever its weight; the weights decide what a warning costs. */
export const CRAWL_WEIGHTS: Record<BlockerId, EditorialWeight & { source: AuditSource }> = {
  http: { weight: 10, reason: "A non-2xx final status or a long redirect chain stops every crawler before the content.", source: { label: "Google, How HTTP status codes affect Google's crawlers", url: "https://developers.google.com/search/docs/crawling-indexing/http-network-errors", checked: "2026-11-30" } },
  noindex: { weight: 10, reason: "noindex removes the page from every index that honours it.", source: { label: "Google, Block Search indexing with noindex", url: "https://developers.google.com/search/docs/crawling-indexing/block-indexing", checked: "2026-11-30" } },
  robots_ai: { weight: 10, reason: "A Disallow for a search or user crawler keeps the page out of that product's answers.", source: { label: "Google, Introduction to robots.txt", url: "https://developers.google.com/search/docs/crawling-indexing/robots/intro", checked: "2026-11-30" } },
  thin_html: { weight: 10, reason: "Plain fetchers do not run JavaScript; a page with almost no server text is empty to them.", source: { label: "Google, JavaScript SEO basics", url: "https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics", checked: "2026-11-30" } },
  canonical: { weight: 5, reason: "A canonical that names another URL sends the credit there; the page may still be read.", source: { label: "Google, How to specify a canonical", url: "https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls", checked: "2026-11-30" } },
  paywall: { weight: 5, reason: "Wall markup declares the content locked for crawlers that honour it; a visible wall hides it.", source: { label: "Google, Subscription and paywalled content", url: "https://developers.google.com/search/docs/appearance/structured-data/paywalled-content", checked: "2026-11-30" } },
  title_h1: { weight: 3, reason: "The title is what the dataset matched against the question; a missing one weakens the match, it does not block.", source: { label: "Google, Influencing your title links", url: "https://developers.google.com/search/docs/appearance/title-link", checked: "2026-11-30" } },
};

/**
 * People: the WCAG rules, weighted like Lighthouse weights axe rules by user
 * impact. Rules whose result is "needs review" or "advice" are listed but not
 * scored, as Lighthouse leaves manual and best-practice audits out of the
 * score; their weight says what they would count if a person confirms them.
 */
export const PEOPLE_WEIGHTS: Record<string, EditorialWeight> = {
  lang: { weight: 7, reason: "Serious: assistive technology picks the wrong voice or dictionary for the whole page." },
  title: { weight: 7, reason: "Serious: the title is how a page is told apart in tabs, history and a screen reader's page list." },
  headings: { weight: 1, reason: "Minor, best practice: a skipped level confuses navigation but fails no criterion." },
  image_alt: { weight: 10, reason: "Critical: an image with no text alternative is content a screen reader user never gets." },
  link_name: { weight: 10, reason: "Critical: a link with no name cannot be chosen from a list of links." },
  button_name: { weight: 10, reason: "Critical: a button with no name cannot be found or understood." },
  form_labels: { weight: 10, reason: "Critical: an unlabelled field cannot be filled in with confidence." },
  autocomplete: { weight: 3, reason: "Moderate: identified fields let browsers and assistive technology fill them; the rule needs a person to confirm the purpose." },
  referenced_ids: { weight: 7, reason: "Serious: a broken or duplicate id silently breaks the label or description it was meant to attach." },
  viewport_zoom: { weight: 10, reason: "Critical: blocked zoom locks out low-vision readers on mobile." },
  table_headers: { weight: 7, reason: "Serious: a data table without header cells reads as a list of unrelated numbers." },
  bypass: { weight: 7, reason: "Serious: without a skip link or landmarks, every page starts with the whole navigation." },
  frame_title: { weight: 7, reason: "Serious: an unnamed frame cannot be told from the next one." },
  aria_valid: { weight: 10, reason: "Critical: invalid ARIA changes what assistive technology announces, often to nothing." },
  timing: { weight: 10, reason: "Critical: content that refreshes or moves on its own cannot be read or paused." },
  password_paste: { weight: 3, reason: "Moderate: blocking paste defeats password managers; the rule flags markers a person should confirm." },
  // Rendered rules (ADR 0025): coming soon in the web checker, listed so the weight is public now.
  axe: { weight: 10, reason: "Critical: the axe-core rule set at level A and AA, run in a browser." },
  contrast: { weight: 7, reason: "Serious: text under the contrast ratio is unreadable for many low-vision readers." },
  target_size: { weight: 7, reason: "Serious: small, crowded targets cannot be hit with a tremor or a large finger." },
  focus_visible: { weight: 3, reason: "Moderate: a keyboard user loses the cursor; a person confirms the ring against the design." },
  focus_obscured: { weight: 3, reason: "Moderate: a focused control under a sticky bar is invisible; a person confirms the layout." },
  reflow: { weight: 7, reason: "Serious: horizontal scrolling at 320 pixels makes the page unreadable when zoomed." },
};

/**
 * Agents: Read rules are vendor documentation about what fetchers get; Act
 * rules are WCAG and ARIA read through the accessibility tree; Declare rules
 * are drafts and conventions. Act and Declare are not proven to change agent
 * success, so they weigh less than Read, and Declare least of all.
 */
export const AGENT_WEIGHTS: Record<string, EditorialWeight> = {
  read_content: { weight: 10, reason: "Without content in the server HTML, every plain fetcher gets an empty page." },
  read_robots: { weight: 10, reason: "A Disallow for an agent fetcher is a closed door for that product." },
  read_wall: { weight: 10, reason: "A bot wall on a plain request ends the visit before the content." },
  read_reachable: { weight: 10, reason: "A non-2xx answer or a long redirect chain stops the fetch." },
  act_names: { weight: 5, reason: "Standard, not proven for agents: a control without a name cannot be chosen from the tree; the benchmark measures whether that changes task success." },
  act_clickable: { weight: 3, reason: "Standard, not proven for agents: a clickable container without a role is invisible in the tree." },
  act_icons: { weight: 2, reason: "Standard, not proven for agents: an icon-only control with no text needs a person to confirm its name." },
  act_hover: { weight: 2, reason: "Standard, not proven for agents: a hover-only menu cannot be opened from the tree; a person confirms it." },
  act_forms: { weight: 3, reason: "Standard, not proven for agents: unlabelled or untyped fields cannot be filled in from the tree." },
  act_state_url: { weight: 1, reason: "Not proven: state in the URL lets an agent return to a view; no standard requires it." },
  act_pagination: { weight: 1, reason: "Not proven: a paged list can be walked; infinite scroll may not be." },
  act_dialogs: { weight: 3, reason: "Standard, not proven for agents: an unnamed or unclosable dialog traps the tree." },
  act_label_in_name: { weight: 3, reason: "Standard, not proven for agents: visible text missing from the name breaks \"click the X button\"." },
  declare_webmcp: { weight: 1, reason: "Not proven, a draft: declared tools may let agents act without guessing." },
  declare_llms: { weight: 1, reason: "Not proven, a convention: Google states it has no effect on Search." },
  declare_markdown: { weight: 1, reason: "Not proven, a convention: a plain-text twin for agents that ask for it." },
  declare_cards: { weight: 1, reason: "Not proven, drafts: an API or agent description at a known path." },
  declare_actions: { weight: 1, reason: "Not proven, a schema.org fact only: a declared action nobody is known to execute." },
};

/** Lighthouse's colour bands, reused for every gauge (performance scoring page, checked 2026-11-30). */
export const SCORE_BANDS = [
  { min: 90, label: "Good", tone: "ok" as const },
  { min: 50, label: "Needs improvement", tone: "accent" as const },
  { min: 0, label: "Poor", tone: "warn" as const },
];

export function scoreBand(value: number): (typeof SCORE_BANDS)[number] {
  return SCORE_BANDS.find((b) => value >= b.min) ?? SCORE_BANDS[SCORE_BANDS.length - 1];
}

export const SCORE_LABEL = "Readiness score. Not a chance of being cited.";

export const SOURCES = {
  lighthousePerformance: { label: "Lighthouse performance scoring: weighted average, colour bands", url: "https://developer.chrome.com/docs/lighthouse/performance/performance-scoring", checked: "2026-11-30" },
  lighthouseAccessibility: { label: "Lighthouse accessibility scoring: weighted average of pass/fail audits by axe impact", url: "https://developer.chrome.com/docs/lighthouse/accessibility/scoring", checked: "2026-11-30" },
};
