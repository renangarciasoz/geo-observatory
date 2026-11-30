/**
 * The Agents checks (docs/accessibility.md, ADR 0024): can an agent read
 * the page (Read), find and operate its controls (Act), and does the site
 * declare what it can do (Declare). Read reuses the GEO blockers. Act rules
 * are WCAG and ARIA read through an agent's eyes; whether they help agents
 * is an EXPERIMENT until the benchmark says. Declare is all EXPERIMENT.
 * Pure functions over already fetched material; no network here.
 */
import { CRAWLERS } from "../crawlers";
import type { Issue } from "../blockers";
import { isAllowed, parseRobots } from "../robots";
import { tokenize } from "../features";
import { accessibleName, labelsFor, textAlternative, visibleText } from "./accname";
import { attr, computedRole, explicitRole, hasAttr, looksClickable, tag } from "./aria";
import { allElements, selectorFor, snippetFor } from "./dom";
import { PROBES, type ProbeResult, type ProbeSpec } from "./probes";
import { fields, item, MAX_ITEMS, userInfoReason, validAutocomplete, visible } from "./rules";
import { AGENTS_LABEL, tally, tallyLine } from "./summary";
import type { A11yBasis, A11yItem, A11yResult, A11yRuleMeta, A11ySeverity, A11yStatus, A11yTree, AgentsReport, AgentsSubgroup } from "./types";

const CHECKED = "2026-11-30";
const WCAG = (slug: string, label: string) => ({ label, url: `https://www.w3.org/WAI/WCAG22/Understanding/${slug}.html`, checked: CHECKED });

/** The fetchers an agent product sends when a person asks about a page: evaluated against the page path. */
export const AGENT_FETCHERS = ["ChatGPT-User", "Claude-User", "Perplexity-User", "Google-Agent"];

export const AGENT_RULES: A11yRuleMeta[] = [
  // Read
  {
    id: "read_content",
    group: "agents",
    subgroup: "read",
    title: "The content is in the server HTML",
    what: "Agents that fetch without a browser (ChatGPT-User, Claude-User, Perplexity-User, Google-Agent) read the first response and run no script. Same fact as the GEO blocker.",
    severity: "fail",
    tag: "STANDARD",
    criteria: [],
    fix: "Render the main content on the server so it is in the first response.",
    source: { label: "OpenAI, Anthropic, Perplexity and Google fetcher pages (docs/accessibility.md)", url: "https://platform.openai.com/docs/bots", checked: CHECKED },
    runs: "static",
  },
  {
    id: "read_robots",
    group: "agents",
    subgroup: "read",
    title: "robots.txt lets the agent fetchers in",
    what: "ChatGPT-User, Claude-User, Perplexity-User and Google-Agent evaluated against this page's path. The vendors say these fetchers may ignore robots.txt, so a disallow is a signal, not a lock. In-browser agents (Claude in Chrome, Perplexity Comet, OpenAI's cloud browser) send a browser user-agent and are not addressed by robots.txt at all.",
    severity: "fail",
    tag: "STANDARD",
    criteria: [],
    fix: "Remove the disallow for those tokens, or accept that the page will not be read on request.",
    source: { label: "Vendor crawler pages, listed with dates in the crawler list", url: "https://platform.openai.com/docs/bots", checked: CHECKED },
    runs: "static",
  },
  {
    id: "read_wall",
    group: "agents",
    subgroup: "read",
    title: "A plain request is not met by a bot wall",
    what: "One GET with our own user-agent, no retries, no other user-agents. Reports the status chain and any challenge or captcha markers in the response. A site can treat browsers differently from this request.",
    severity: "fail",
    tag: "STANDARD",
    criteria: [],
    fix: "Let verified agents through at the wall: signed requests for OpenAI's cloud browser, the published IP lists for Google and Anthropic, user-agent rules for the fetchers. Never a bypass.",
    source: { label: "OpenAI cloud browser allowlisting; Google user-triggered fetchers; Anthropic agentic browsers", url: "https://help.openai.com/en/articles/11845367-chatgpt-works-cloud-browser-allowlisting", checked: CHECKED },
    runs: "static",
  },
  {
    id: "read_reachable",
    group: "agents",
    subgroup: "read",
    title: "The page answers 2xx within two redirects",
    what: "The final status and the redirect chain, from the GEO blocker.",
    severity: "fail",
    tag: "STANDARD",
    criteria: [],
    fix: "Make the final URL answer 200 and link straight to it.",
    source: { label: "ADR 0014, the HTTP status rule", url: "https://github.com/renangarciasoz/geo-observatory/blob/main/docs/adr/0014-technical-blockers-and-crawler-list.md", checked: CHECKED },
    runs: "static",
  },
  // Act
  {
    id: "act_names",
    group: "agents",
    subgroup: "act",
    title: "Every control has a role and a name",
    what: "What tree-reading agents get for each control is a role and a name; a control with no name is one the agent cannot choose. Rule from WCAG and the accessible name computation; the agent benefit is not proven.",
    severity: "fail",
    tag: "STANDARD",
    criteria: ["4.1.2"],
    fix: "Name the control with text, an image alternative, a label or an ARIA label.",
    source: WCAG("name-role-value", "Understanding 4.1.2 Name, Role, Value; accname 1.2"),
    runs: "static",
  },
  {
    id: "act_clickable",
    group: "agents",
    subgroup: "act",
    title: "No clickable containers without a role",
    what: "A div or span wired for clicks with no role is not a control in the tree, so agents and keyboards skip it.",
    severity: "fail",
    tag: "STANDARD",
    criteria: ["4.1.2", "2.1.1"],
    fix: "Use a button or a link; or add a role, a tabindex of 0 and key handling.",
    source: WCAG("name-role-value", "Understanding 4.1.2, failure F59"),
    runs: "static",
  },
  {
    id: "act_icons",
    group: "agents",
    subgroup: "act",
    title: "Icon-only controls say what they do",
    what: "A button or link with no visible text whose name is generic (icon, button, image, a file name, an icon ligature). Controls with no name at all are counted under the names rule.",
    severity: "needs_review",
    tag: "STANDARD",
    criteria: ["4.1.2", "2.4.4"],
    fix: "Give it a label that names the action: Open menu, Search, Close.",
    source: WCAG("link-purpose-in-context", "Understanding 2.4.4; failure F89"),
    runs: "static",
  },
  {
    id: "act_hover",
    group: "agents",
    subgroup: "act",
    title: "Menus do not open on hover only",
    what: "A navigation item with a hidden submenu whose trigger is neither a button nor marked with an expanded state. A heuristic over the markup, so it needs review.",
    severity: "needs_review",
    tag: "STANDARD",
    criteria: ["2.1.1", "1.4.13"],
    fix: "Make the trigger a button with an expanded state that opens on click and keyboard.",
    source: WCAG("keyboard", "Understanding 2.1.1 Keyboard; ARIA disclosure navigation pattern"),
    runs: "static",
  },
  {
    id: "act_forms",
    group: "agents",
    subgroup: "act",
    title: "Forms are labelled and typed",
    what: "Per form: fields with a label, fields about the person with an autocomplete token, a named submit control. A labelled form is also what a WebMCP declarative tool is built from.",
    severity: "fail",
    tag: "STANDARD",
    criteria: ["3.3.2", "1.3.5"],
    fix: "Label every field, add autocomplete tokens to fields about the person, name the submit button.",
    source: WCAG("labels-or-instructions", "Understanding 3.3.2; Chrome WebMCP declarative API"),
    runs: "static",
  },
  {
    id: "act_state_url",
    group: "agents",
    subgroup: "act",
    title: "State lives in the URL",
    what: "Search and filter forms submit with GET so a result has an address; tabs are links or carry a parameter. No standard requires it: the hypothesis is that an agent can return to and share a state it can name.",
    severity: "needs_review",
    tag: "EXPERIMENT",
    criteria: [],
    fix: "Use method=\"get\" for search and filters; make tabs links with their own URL.",
    source: { label: "HTML, form submission with GET (the mechanism only)", url: "https://html.spec.whatwg.org/multipage/form-control-infrastructure.html#form-submission-algorithm", checked: CHECKED },
    runs: "static",
  },
  {
    id: "act_pagination",
    group: "agents",
    subgroup: "act",
    title: "Lists do not depend on infinite scroll",
    what: "A page with infinite-scroll markers and no next link or pagination. Not required by a standard.",
    severity: "needs_review",
    tag: "EXPERIMENT",
    criteria: [],
    fix: "Add real next links next to the infinite scroll.",
    source: { label: "HTML link types, rel=next", url: "https://html.spec.whatwg.org/multipage/links.html#link-type-next", checked: CHECKED },
    runs: "static",
  },
  {
    id: "act_dialogs",
    group: "agents",
    subgroup: "act",
    title: "Dialogs are named, modal and closable",
    what: "Every dialog has a name; a dialog role declares whether it is modal; a dialog open at load has a close control with a name.",
    severity: "fail",
    tag: "STANDARD",
    criteria: ["4.1.2", "2.4.3"],
    fix: "Use the dialog element with showModal, name it, and give the close button a name.",
    source: WCAG("name-role-value", "Understanding 4.1.2; ARIA modal dialog pattern"),
    runs: "static",
  },
  {
    id: "act_label_in_name",
    group: "agents",
    subgroup: "act",
    title: "The visible text is in the accessible name",
    what: "A control with visible text and an ARIA label whose name does not contain that text: a person says one thing, the agent is told another.",
    severity: "fail",
    tag: "STANDARD",
    criteria: ["2.5.3"],
    fix: "Start the ARIA label with the visible text, or remove it.",
    source: WCAG("label-in-name", "Understanding 2.5.3 Label in Name"),
    runs: "static",
  },
  // Declare
  {
    id: "declare_webmcp",
    group: "agents",
    subgroup: "declare",
    title: "WebMCP tools are declared",
    what: "Forms annotated as tools (the declarative API) are visible in the markup. Tools registered by script need a browser, so without one the result is \"not detectable\", never \"none\". A W3C community draft in a Chrome origin trial; no other browser ships it.",
    severity: "needs_review",
    tag: "EXPERIMENT",
    criteria: [],
    fix: "Annotate the main form with a tool name and description, or register a tool in script; keep the normal form working.",
    source: { label: "Chrome, WebMCP declarative API; W3C WebMCP draft", url: "https://developer.chrome.com/docs/ai/webmcp/declarative-api", checked: CHECKED },
    runs: "static",
  },
  {
    id: "declare_llms",
    group: "agents",
    subgroup: "declare",
    title: "An llms.txt file describes the site",
    what: "The file exists at the root and follows the shape: a heading, an optional summary, sections with link lists. Google says it does nothing for Google Search; Lighthouse treats a missing file as not applicable.",
    severity: "needs_review",
    tag: "EXPERIMENT",
    criteria: [],
    fix: "Write one by hand: what the site is and where the useful pages are.",
    source: { label: "llms.txt v2.1", url: "https://llmstxt.org/", checked: CHECKED },
    runs: "static",
  },
  {
    id: "declare_markdown",
    group: "agents",
    subgroup: "declare",
    title: "A markdown version of the page exists",
    what: "A link relation or header pointing at a markdown version, or the page's URL with .md appended answering with markdown.",
    severity: "needs_review",
    tag: "EXPERIMENT",
    criteria: [],
    fix: "Serve the page's text as markdown at a sibling URL and link it with rel=\"alternate\".",
    source: { label: "llms.txt v2.1, markdown versions", url: "https://llmstxt.org/", checked: CHECKED },
    runs: "static",
  },
  {
    id: "declare_cards",
    group: "agents",
    subgroup: "declare",
    title: "A machine-readable API or agent description",
    what: "A service description link, an OpenAPI document at the conventional path, an MCP server card at one of the draft paths, or an A2A agent card. Each probe names the draft its path comes from; none is in a finished standard.",
    severity: "needs_review",
    tag: "EXPERIMENT",
    criteria: [],
    fix: "Only if the site has an API or an agent: publish the description at the conventional path.",
    source: { label: "RFC 8631; MCP SEP-2127, SEP-1649, SEP-1960; A2A 1.0", url: "https://www.rfc-editor.org/rfc/rfc8631", checked: CHECKED },
    runs: "static",
  },
  {
    id: "declare_actions",
    group: "agents",
    subgroup: "declare",
    title: "Structured data declares an action",
    what: "A potentialAction in the page's JSON-LD with a target on the same host. Google stopped using the search action in 2024, so this is a schema.org fact only. The target is not fetched.",
    severity: "needs_review",
    tag: "EXPERIMENT",
    criteria: [],
    fix: "Only if the site has a search or an action: a SearchAction with a working template.",
    source: { label: "schema.org potentialAction; Google, farewell sitelinks search box", url: "https://schema.org/potentialAction", checked: CHECKED },
    runs: "static",
  },
];

export function agentRule(id: string): A11yRuleMeta {
  const r = AGENT_RULES.find((x) => x.id === id);
  if (!r) throw new Error(`Unknown agents rule ${id}`);
  return r;
}

const RANK: Record<A11ySeverity, number> = { fail: 3, needs_review: 2, advice: 1 };

function build(id: string, items: A11yItem[], note: string, basis: A11yBasis, status?: A11yStatus): A11yResult {
  const meta = agentRule(id);
  let computed: A11yStatus = "pass";
  if (items.length) computed = items.reduce<A11ySeverity>((acc, i) => (RANK[i.severity ?? meta.severity] > RANK[acc] ? (i.severity ?? meta.severity) : acc), items[0].severity ?? meta.severity);
  return { ...meta, status: status ?? computed, count: items.length, items: items.slice(0, MAX_ITEMS), note, basis };
}

export interface AgentsInput {
  doc: Document;
  html: string;
  mode: "url" | "draft";
  finalUrl: string;
  /** The GEO blocker results (http, thin_html), already computed. */
  issues: Issue[];
  robots: { status: number; text: string } | null;
  llms: { status: number; text: string } | null;
  /** The Link response header of the page, if any. */
  linkHeader: string | null;
  probes: ProbeResult[];
  tree: A11yTree;
  /** What the Act rules read: the server HTML, or a DOM after JavaScript. */
  basis: A11yBasis;
}

// Read

function readContent(input: AgentsInput): A11yResult {
  const thin = input.issues.find((i) => i.id === "thin_html");
  const words = tokenize(input.doc.body?.textContent ?? "").length;
  const noscript = input.doc.querySelector("noscript");
  const jsMessage = /enable javascript|requires javascript|turn on javascript/i.test(noscript?.textContent ?? "") || /enable javascript|requires javascript/i.test(input.html.slice(0, 20_000));
  const items: A11yItem[] = [];
  if (thin?.found) items.push({ selector: "html", snippet: thin.evidence, note: "very little text in the server HTML" });
  else if (jsMessage && words < 100) items.push({ selector: noscript ? selectorFor(noscript) : "html", snippet: noscript ? snippetFor(noscript, true) : "", note: "the page asks for JavaScript and has little text without it" });
  if (input.mode === "draft") return build("read_content", [], "A pasted draft: the server response was not fetched.", input.basis, "not_checked");
  return build("read_content", items, items.length ? "" : `${words.toLocaleString("en-US")} words in the server HTML.`, input.basis);
}

function readRobots(input: AgentsInput): A11yResult {
  if (input.mode === "draft") return build("read_robots", [], "A pasted draft: robots.txt was not fetched.", input.basis, "not_checked");
  if (!input.robots) return build("read_robots", [], "robots.txt could not be fetched, so the fetcher rules were not checked.", input.basis, "not_checked");
  if (input.robots.status === 404 || input.robots.status === 410) return build("read_robots", [], "No robots.txt: every fetcher is allowed.", input.basis);
  if (input.robots.status >= 400) return build("read_robots", [{ selector: "/robots.txt", snippet: `GET /robots.txt → ${input.robots.status}`, note: "a server error on robots.txt makes many fetchers stop", severity: "needs_review" }], "", input.basis);
  const file = parseRobots(input.robots.text);
  let path = "/";
  try {
    const u = new URL(input.finalUrl);
    path = u.pathname + u.search;
  } catch {
    // keep "/"
  }
  const items: A11yItem[] = [];
  const allowed: string[] = [];
  for (const token of AGENT_FETCHERS) {
    const crawler = CRAWLERS.find((c) => c.token === token);
    const verdict = isAllowed(file, token, path);
    if (!verdict.allowed && verdict.rule) {
      items.push({ selector: "/robots.txt", snippet: `User-agent: ${verdict.matchedAgent}, line ${verdict.rule.line}: ${verdict.rule.raw}`, note: `${token} (${crawler?.vendor ?? ""}) is disallowed for ${path}` });
    } else allowed.push(token);
  }
  return build("read_robots", items, items.length ? "" : `${allowed.join(", ")} allowed for ${path}.`, input.basis);
}

const WALL_MARKERS: [RegExp, string][] = [
  [/cf-chl|_cf_chl|challenge-platform|cf-browser-verification|cf_chl_opt/i, "Cloudflare challenge"],
  [/challenges\.cloudflare\.com\/turnstile|cf-turnstile/i, "Cloudflare Turnstile"],
  [/hcaptcha\.com|h-captcha/i, "hCaptcha"],
  [/google\.com\/recaptcha|g-recaptcha|grecaptcha/i, "reCAPTCHA"],
  [/px-captcha|_pxhd|perimeterx/i, "PerimeterX"],
  [/datadome|dd\.js|captcha-delivery\.com/i, "DataDome"],
  [/verify you are human|verify that you are human|prove you are human|are you a robot|checking your browser|just a moment\.\.\./i, "a \"verify you are human\" text"],
];

function readWall(input: AgentsInput): A11yResult {
  if (input.mode === "draft") return build("read_wall", [], "A pasted draft: no request was made.", input.basis, "not_checked");
  const http = input.issues.find((i) => i.id === "http");
  const items: A11yItem[] = [];
  const chain = http?.evidence || http?.fix || "";
  if (http?.found && http.severity === "blocker" && /\b(401|403|429|503)\b/.test(chain)) items.push({ selector: "response", snippet: chain, note: "the status a wall answers with" });
  const words = tokenize(input.doc.body?.textContent ?? "").length;
  const found = WALL_MARKERS.filter(([re]) => re.test(input.html)).map(([, label]) => label);
  if (found.length) {
    const soft = words >= 100;
    items.push({
      selector: "html",
      snippet: `markers: ${found.join(", ")}; ${words.toLocaleString("en-US")} words in the response`,
      note: soft ? "a captcha or challenge script on a page that still serves its content; an agent cannot solve it where it gates an action" : "a challenge page in place of the content",
      severity: soft ? "needs_review" : "fail",
    });
  }
  const note = items.length ? "" : `One plain GET with our user-agent answered ${chain || "normally"} with no challenge or captcha markers. A site can still treat browsers differently.`;
  return build("read_wall", items, note, input.basis);
}

function readReachable(input: AgentsInput): A11yResult {
  if (input.mode === "draft") return build("read_reachable", [], "A pasted draft: no request was made.", input.basis, "not_checked");
  const http = input.issues.find((i) => i.id === "http");
  const items: A11yItem[] = [];
  if (http?.found) items.push({ selector: "response", snippet: http.evidence, note: http.severity === "blocker" ? "not a 2xx final status" : "three or more redirects", severity: http.severity === "blocker" ? "fail" : "needs_review" });
  return build("read_reachable", items, items.length ? "" : http?.fix ?? "", input.basis);
}

// Act

function actNames(input: AgentsInput): A11yResult {
  const items: A11yItem[] = input.tree.nodes.filter((n) => n.interactive && !n.name).map((n) => ({ selector: n.selector, snippet: `- ${n.role} ""`, note: "no name in the tree" }));
  const total = input.tree.interactiveCount;
  const unnamed = input.tree.unnamedCount;
  const note = unnamed ? "" : `${total} control${total === 1 ? "" : "s"} in the tree, every one with a role and a name.`;
  const r = build("act_names", items, note, input.basis);
  return { ...r, count: unnamed };
}

function actClickable(input: AgentsInput): A11yResult {
  const items: A11yItem[] = [];
  for (const el of visible(allElements(input.doc))) {
    const t = tag(el);
    if (t !== "div" && t !== "span" && t !== "li" && t !== "p" && t !== "img" && t !== "svg") continue;
    // A role makes it a control in the tree; a tabindex alone makes it focusable but still nameless as a control.
    if (explicitRole(el)) continue;
    const why = looksClickable(el);
    if (why) items.push(item(el, `${why}, no role`));
  }
  return build("act_clickable", items, items.length ? "" : "No container wired for clicks without a role.", input.basis);
}

const GENERIC_NAME = /^(icon|button|image|img|svg|link|menu|toggle|more|arrow|chevron|close_?icon|[a-z_]+_(icon|outline|open|right|left|down|up)|\w+\.(svg|png|jpe?g|gif|webp))$/i;

function actIcons(input: AgentsInput): A11yResult {
  const items: A11yItem[] = [];
  let iconOnly = 0;
  for (const el of visible(Array.from(input.doc.querySelectorAll('a[href], button, [role="button"], [role="link"]')))) {
    if (visibleText(el)) continue;
    const name = accessibleName(el).name;
    if (!name) continue; // counted under act_names
    iconOnly += 1;
    if (GENERIC_NAME.test(name)) items.push(item(el, `icon-only control named "${name.slice(0, 40)}"`));
  }
  return build("act_icons", items, items.length ? "" : iconOnly ? `${iconOnly} icon-only control${iconOnly === 1 ? "" : "s"}, each with a name that says something.` : "No icon-only controls.", input.basis);
}

function actHover(input: AgentsInput): A11yResult {
  const items: A11yItem[] = [];
  for (const li of Array.from(input.doc.querySelectorAll("nav li, [role=navigation] li, [role=menubar] li, nav [role=menuitem]"))) {
    const sub = Array.from(li.children).find((c) => tag(c) === "ul" || tag(c) === "ol" || attr(c, "role") === "menu" || attr(c, "role") === "group");
    if (!sub) continue;
    const trigger = Array.from(li.children).find((c) => c !== sub && (tag(c) === "a" || tag(c) === "button" || tag(c) === "span" || tag(c) === "div"));
    if (!trigger) continue;
    const hasToggle = Array.from(li.children).some((c) => c !== sub && (tag(c) === "button" || hasAttr(c, "aria-expanded") || c.querySelector("button, [aria-expanded]")));
    if (hasToggle) continue;
    items.push(item(trigger, "a submenu under this item with no button or expanded state to open it", undefined, true));
  }
  return build("act_hover", items, items.length ? "" : "No navigation submenu without a toggle.", input.basis);
}

function actForms(input: AgentsInput): A11yResult {
  const items: A11yItem[] = [];
  const forms = visible(Array.from(input.doc.querySelectorAll("form")));
  const allFields = fields(input.doc);
  let summary = "";
  for (const form of forms) {
    const own = allFields.filter((f) => f.closest("form") === form);
    if (!own.length) continue;
    const unlabelled = own.filter((f) => !accessibleName(f).name);
    const about = own.filter((f) => userInfoReason(f) && !["checkbox", "radio", "search"].includes((attr(f, "type") ?? "").toLowerCase()));
    const untyped = about.filter((f) => {
      const ac = attr(f, "autocomplete");
      return !ac || !ac.trim() || ac.trim().toLowerCase() === "on" || !validAutocomplete(ac);
    });
    const submit = Array.from(form.querySelectorAll('button:not([type="button"]):not([type="reset"]), input[type="submit"], input[type="image"]')).find((b) => accessibleName(b).name);
    const line = `${own.length} field${own.length === 1 ? "" : "s"}, ${own.length - unlabelled.length} labelled, ${about.length - untyped.length} of ${about.length} about the person typed, submit ${submit ? `"${accessibleName(submit).name.slice(0, 30)}"` : "unnamed or missing"}`;
    if (unlabelled.length) items.push(item(form, `${line}; ${unlabelled.length} unlabelled`, "fail"));
    else if (untyped.length) items.push(item(form, `${line}; ${untyped.length} without a token`, "needs_review"));
    else if (!submit) items.push(item(form, `${line}`, "needs_review"));
    else summary += `${summary ? "; " : ""}${line}`;
  }
  return build("act_forms", items, items.length ? "" : forms.length ? `${forms.length} form${forms.length === 1 ? "" : "s"}: ${summary || "no fields"}.` : "No forms.", input.basis);
}

function actStateUrl(input: AgentsInput): A11yResult {
  const items: A11yItem[] = [];
  for (const form of visible(Array.from(input.doc.querySelectorAll("form")))) {
    const method = (attr(form, "method") ?? "get").toLowerCase();
    const searchy = attr(form, "role") === "search" || form.querySelector('input[type="search"], [name="q"], [name="query"], [name="s"], [name="search"]') !== null || /search|filter|sort/i.test(`${attr(form, "id") ?? ""} ${attr(form, "class") ?? ""} ${attr(form, "action") ?? ""}`);
    if (searchy && method === "post") items.push(item(form, "a search or filter form that submits with POST, so its result has no address"));
  }
  for (const list of visible(Array.from(input.doc.querySelectorAll('[role="tablist"]')))) {
    const tabs = Array.from(list.querySelectorAll('[role="tab"]'));
    if (tabs.length && !tabs.some((t) => tag(t) === "a" && hasAttr(t, "href"))) items.push(item(list, `${tabs.length} tabs with no URL of their own`));
  }
  return build("act_state_url", items, items.length ? "" : "Search and filter forms use GET; tabs, if any, are links.", input.basis);
}

function actPagination(input: AgentsInput): A11yResult {
  const markers = input.doc.querySelector('[data-infinite-scroll], [data-infinite], [class*="infinite-scroll" i], [class*="infinitescroll" i], [id*="infinite-scroll" i]');
  const scriptHint = /infinite[-_ ]?scroll|IntersectionObserver\([^)]*load/i.test(input.html);
  if (!markers && !scriptHint) return build("act_pagination", [], "No infinite-scroll markers.", input.basis);
  const next = input.doc.querySelector('a[rel="next"], link[rel="next"], nav[aria-label*="pagination" i], .pagination a, a[href*="page="]') ?? Array.from(input.doc.querySelectorAll("a[href]")).find((a) => /^(next|older|more)\b/i.test(textAlternative(a).trim()));
  const items: A11yItem[] = [];
  if (!next) items.push(markers ? item(markers, "infinite scroll with no next link or pagination") : { selector: "script", snippet: "infinite scroll in script", note: "no next link or pagination found" });
  return build("act_pagination", items, items.length ? "" : "Infinite scroll with a next link next to it.", input.basis);
}

function actDialogs(input: AgentsInput): A11yResult {
  const items: A11yItem[] = [];
  const dialogs = Array.from(input.doc.querySelectorAll('dialog, [role="dialog"], [role="alertdialog"]'));
  for (const d of dialogs) {
    const name = accessibleName(d).name;
    if (!name) items.push(item(d, "no name", "fail"));
    const native = tag(d) === "dialog";
    if (!native && !hasAttr(d, "aria-modal")) items.push(item(d, "a dialog role with no aria-modal, so agents cannot tell whether the page behind it is usable", "needs_review"));
    const open = native ? hasAttr(d, "open") : !/display:\s*none/i.test(attr(d, "style") ?? "") && !hasAttr(d, "hidden") && attr(d, "aria-hidden") !== "true";
    if (open) {
      const close = Array.from(d.querySelectorAll("button, [role=button], a[href]")).find((b) => /close|dismiss|accept|agree|got it|ok|no thanks|later|×|✕/i.test(accessibleName(b).name));
      if (!close) items.push(item(d, "open at load with no close control an agent can name", "needs_review"));
    }
  }
  return build("act_dialogs", items, items.length ? "" : dialogs.length ? `${dialogs.length} dialog${dialogs.length === 1 ? "" : "s"}, named and closable.` : "No dialogs in the markup.", input.basis);
}

function norm(s: string): string {
  return s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

function actLabelInName(input: AgentsInput): A11yResult {
  const items: A11yItem[] = [];
  for (const el of visible(Array.from(input.doc.querySelectorAll('a[href], button, [role="button"], [role="link"], [role="tab"], [role="menuitem"], input[type="submit"], input[type="button"]')))) {
    if (!hasAttr(el, "aria-label") && !hasAttr(el, "aria-labelledby")) continue;
    const text = norm(visibleText(el));
    if (!text) continue;
    const name = norm(accessibleName(el).name);
    if (!name.includes(text)) items.push(item(el, `visible "${text.slice(0, 40)}", named "${name.slice(0, 40)}"`));
  }
  return build("act_label_in_name", items, items.length ? "" : "Every control with visible text and an ARIA label keeps the text in its name.", input.basis);
}

// Declare

function declareWebmcp(input: AgentsInput): A11yResult {
  const items: A11yItem[] = [];
  const forms = Array.from(input.doc.querySelectorAll("form[toolname][tooldescription]"));
  for (const f of forms) {
    const names = Array.from(f.querySelectorAll("input[name], select[name], textarea[name]")).map((e) => attr(e, "name")).filter(Boolean);
    items.push({ selector: selectorFor(f), snippet: `tool "${attr(f, "toolname")}": ${(attr(f, "tooldescription") ?? "").slice(0, 80)}`, note: `declarative form, parameters: ${names.join(", ") || "none"}`, severity: "advice" });
  }
  const scripts = Array.from(input.doc.querySelectorAll("script:not([src])")).map((s) => s.textContent ?? "");
  const imperative = scripts.some((s) => /modelContext\s*\.\s*(registerTool|provideContext)/.test(s));
  if (forms.length) return { ...build("declare_webmcp", items, "", input.basis), status: "pass", note: `${forms.length} declarative tool${forms.length === 1 ? "" : "s"} in the markup${imperative ? "; script also registers tools, not verified without a browser" : ""}.` };
  if (imperative) return build("declare_webmcp", [{ selector: "script", snippet: "modelContext.registerTool or provideContext in an inline script", note: "registers tools with JavaScript, not verified without a browser", severity: "needs_review" }], "", input.basis);
  return build("declare_webmcp", [], "No declarative tool in the markup. Tools registered by script are not detectable without a browser.", input.basis, "not_checked");
}

/** The llms.txt shape from llmstxt.org: an H1 first, an optional blockquote, H2 sections with link lists. */
export function llmsShape(text: string): { ok: boolean; title: string; sections: number; links: number; problem: string } {
  const lines = text.split(/\r?\n/);
  const first = lines.find((l) => l.trim());
  const title = first && /^#\s+/.test(first) ? first.replace(/^#\s+/, "").trim() : "";
  const sections = lines.filter((l) => /^##\s+/.test(l)).length;
  const links = lines.filter((l) => /^\s*[-*]\s+\[[^\]]+\]\([^)]+\)/.test(l)).length;
  let problem = "";
  if (!title) problem = "the first line is not a level-1 heading";
  else if (!links) problem = "no link list";
  return { ok: !problem, title, sections, links, problem };
}

function declareLlms(input: AgentsInput): A11yResult {
  if (input.mode === "draft") return build("declare_llms", [], "A pasted draft: the file was not fetched.", input.basis, "not_checked");
  if (!input.llms) return build("declare_llms", [], "The file could not be fetched.", input.basis, "not_checked");
  if (input.llms.status < 200 || input.llms.status >= 300 || !input.llms.text.trim()) return build("declare_llms", [], `No llms.txt (${input.llms.status || "no answer"}).`, input.basis, "none");
  const shape = llmsShape(input.llms.text);
  if (!shape.ok) return build("declare_llms", [{ selector: "/llms.txt", snippet: input.llms.text.slice(0, 120).replace(/\s+/g, " "), note: shape.problem, severity: "needs_review" }], "", input.basis);
  return build("declare_llms", [], `"${shape.title.slice(0, 60)}", ${shape.sections} section${shape.sections === 1 ? "" : "s"}, ${shape.links} link${shape.links === 1 ? "" : "s"}.`, input.basis, "pass");
}

function declareMarkdown(input: AgentsInput): A11yResult {
  const link = Array.from(input.doc.querySelectorAll('link[rel~="alternate"]')).find((l) => /markdown/i.test(attr(l, "type") ?? ""));
  if (link) return build("declare_markdown", [], `Link relation: ${attr(link, "href")}`, input.basis, "pass");
  if (input.linkHeader && /rel="?alternate"?/i.test(input.linkHeader) && /text\/markdown/i.test(input.linkHeader)) return build("declare_markdown", [], `Link header: ${input.linkHeader.slice(0, 120)}`, input.basis, "pass");
  if (input.mode === "draft") return build("declare_markdown", [], "No link relation in the draft; the markdown twin was not probed.", input.basis, "none");
  const md = input.probes.find((p) => p.id === "page_md");
  if (md && md.status >= 200 && md.status < 300 && (md.contentType === "text/markdown" || md.contentType === "text/plain")) return build("declare_markdown", [], `${md.url} answers ${md.status} as ${md.contentType}.`, input.basis, "pass");
  return build("declare_markdown", [], `No markdown link relation or header${md ? `; ${md.url} answered ${md.status || "nothing"}${md.contentType ? ` as ${md.contentType}` : ""}` : ""}.`, input.basis, "none");
}

function jsonName(head: string): string {
  try {
    const obj = JSON.parse(head) as { name?: unknown; info?: { title?: unknown } };
    const n = typeof obj.name === "string" ? obj.name : typeof obj.info?.title === "string" ? obj.info.title : "";
    return n.slice(0, 60);
  } catch {
    return "";
  }
}

function declareCards(input: AgentsInput): A11yResult {
  const items: A11yItem[] = [];
  const serviceDesc = input.doc.querySelector('link[rel~="service-desc"]');
  if (serviceDesc) items.push({ selector: selectorFor(serviceDesc), snippet: snippetFor(serviceDesc), note: "service description link (RFC 8631)", severity: "advice" });
  if (input.mode === "draft") return build("declare_cards", items, items.length ? "" : "A pasted draft: the well-known paths were not probed.", input.basis, items.length ? "pass" : "not_checked");
  const found: string[] = [];
  const tried: string[] = [];
  for (const p of input.probes) {
    if (p.id === "page_md") continue;
    const spec: ProbeSpec = PROBES.find((s) => s.id === p.id)!;
    tried.push(spec.path);
    if (p.status >= 200 && p.status < 300 && p.contentType === "application/json") {
      const name = jsonName(p.head);
      found.push(spec.path);
      items.push({ selector: spec.path, snippet: `${p.status} application/json${name ? `, name "${name}"` : ""}`, note: `from ${spec.draft}`, severity: "advice" });
    }
  }
  if (items.length) return { ...build("declare_cards", items, "", input.basis), status: "pass", note: `${found.length || "a"} description${found.length === 1 ? "" : "s"} found.` };
  return build("declare_cards", [], `Nothing at ${tried.join(", ")}, no service description link.`, input.basis, "none");
}

interface Action {
  type: string;
  target: string;
}

function collectActions(value: unknown, out: Action[], depth = 0): void {
  if (!value || typeof value !== "object" || depth > 6) return;
  if (Array.isArray(value)) {
    for (const v of value) collectActions(v, out, depth + 1);
    return;
  }
  const obj = value as Record<string, unknown>;
  const pa = obj.potentialAction;
  if (pa) {
    for (const a of Array.isArray(pa) ? pa : [pa]) {
      if (!a || typeof a !== "object") continue;
      const act = a as Record<string, unknown>;
      const type = String(act["@type"] ?? "Action");
      const t = act.target;
      const target = typeof t === "string" ? t : t && typeof t === "object" ? String((t as Record<string, unknown>).urlTemplate ?? "") : "";
      out.push({ type, target });
    }
  }
  for (const k of ["@graph", "mainEntity", "isPartOf", "publisher"]) if (obj[k]) collectActions(obj[k], out, depth + 1);
}

function declareActions(input: AgentsInput): A11yResult {
  const actions: Action[] = [];
  for (const s of Array.from(input.doc.querySelectorAll('script[type="application/ld+json"]'))) {
    try {
      collectActions(JSON.parse(s.textContent ?? ""), actions);
    } catch {
      // invalid JSON-LD is the People/SEO side's problem; nothing to declare here
    }
  }
  if (!actions.length) return build("declare_actions", [], "No potentialAction in the JSON-LD.", input.basis, "none");
  let host = "";
  try {
    host = new URL(input.finalUrl).hostname.replace(/^www\./, "");
  } catch {
    // draft
  }
  const items: A11yItem[] = [];
  for (const a of actions) {
    let sameHost = true;
    try {
      sameHost = !host || new URL(a.target.replace(/\{[^}]*\}/g, "x"), input.finalUrl || "https://example.com/").hostname.replace(/^www\./, "") === host;
    } catch {
      sameHost = false;
    }
    items.push({ selector: "JSON-LD", snippet: `${a.type} → ${a.target.slice(0, 100) || "(no target)"}`, note: !a.target ? "no target" : sameHost ? "target on this host, not fetched" : "target on another host", severity: !a.target || !sameHost ? "needs_review" : "advice" });
  }
  const bad = items.some((i) => i.severity === "needs_review");
  return { ...build("declare_actions", items, "", input.basis), status: bad ? "needs_review" : "pass", note: bad ? "" : `${actions.length} action${actions.length === 1 ? "" : "s"} declared.` };
}

export function runAgents(input: AgentsInput): AgentsReport {
  const read = [readContent(input), readRobots(input), readWall(input), readReachable(input)];
  const act = [actNames(input), actClickable(input), actIcons(input), actHover(input), actForms(input), actStateUrl(input), actPagination(input), actDialogs(input), actLabelInName(input)];
  const declare = [declareWebmcp(input), declareLlms(input), declareMarkdown(input), declareCards(input), declareActions(input)];
  const t: Record<AgentsSubgroup, { pass: number; total: number }> = { read: tally(read), act: tally(act), declare: tally(declare) };
  return { read, act, declare, tally: t, line: tallyLine(t), label: AGENTS_LABEL, basis: input.basis };
}

export function roleAndName(el: Element): string {
  const role = computedRole(el) ?? tag(el);
  const name = accessibleName(el).name;
  return `${role}${name ? ` "${name}"` : ' ""'}`;
}

export { labelsFor };
