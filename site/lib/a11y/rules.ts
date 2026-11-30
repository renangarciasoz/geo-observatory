/**
 * The People rules that run on markup alone (docs/accessibility.md, P1 to
 * P16): pure functions over a parsed document, the same on the server
 * (linkedom) and in a browser. Every rule returns its metadata, a status,
 * the elements affected with a selector and a shortened start tag, and a fix.
 * No weights, no score (ADR 0024).
 */
import { accessibleName, labelsFor, textAlternative } from "./accname";
import { ARIA_ATTRIBUTES, attr, computedRole, explicitRole, hasAttr, isFocusable, isHiddenFromTree, isInteractive, REQUIRED_ATTRIBUTES, tag } from "./aria";
import { allElements, selectorFor, snippetFor } from "./dom";
import type { A11yItem, A11yResult, A11yRuleMeta, A11ySeverity, A11yStatus } from "./types";

const CHECKED = "2026-11-30";
const WCAG = (slug: string, label: string) => ({ label, url: `https://www.w3.org/WAI/WCAG22/Understanding/${slug}.html`, checked: CHECKED });
const AXE = { label: "axe-core rule descriptions", url: "https://github.com/dequelabs/axe-core/blob/develop/doc/rule-descriptions.md", checked: CHECKED };

/** How many affected elements a result carries. The count is always the total. */
export const MAX_ITEMS = 25;

export const PEOPLE_RULES: A11yRuleMeta[] = [
  {
    id: "lang",
    group: "people",
    title: "The page declares its language",
    what: "The root element has a lang attribute with a valid language tag, and any lang on other elements is valid.",
    severity: "fail",
    tag: "STANDARD",
    criteria: ["3.1.1", "3.1.2"],
    fix: "Add lang to the root element, with the page's language, for example lang=\"en\" or lang=\"pt-BR\".",
    source: WCAG("language-of-page", "Understanding 3.1.1 Language of Page"),
    runs: "static",
  },
  {
    id: "title",
    group: "people",
    title: "The page has a title",
    what: "A non-empty title element in the head.",
    severity: "fail",
    tag: "STANDARD",
    criteria: ["2.4.2"],
    fix: "Write a title that says what the page is about.",
    source: WCAG("page-titled", "Understanding 2.4.2 Page Titled"),
    runs: "static",
  },
  {
    id: "headings",
    group: "people",
    title: "Headings are in order",
    what: "One level-1 heading, no empty headings, no skipped levels. WCAG does not fail a page for this; it is documented practice.",
    severity: "advice",
    tag: "STANDARD",
    criteria: ["2.4.6", "1.3.1"],
    fix: "One level-1 heading that names the page; nest the rest without skipping a level; remove empty headings.",
    source: WCAG("headings-and-labels", "Understanding 2.4.6 Headings and Labels"),
    runs: "static",
  },
  {
    id: "image_alt",
    group: "people",
    title: "Images have a text alternative",
    what: "Every image has an alt attribute (empty for decoration) or is marked presentational; image inputs, image maps and inline graphics have a name.",
    severity: "fail",
    tag: "STANDARD",
    criteria: ["1.1.1"],
    fix: "Describe what the image conveys in alt, or mark it decorative with an empty alt.",
    source: WCAG("non-text-content", "Understanding 1.1.1 Non-text Content"),
    runs: "static",
  },
  {
    id: "link_name",
    group: "people",
    title: "Links have a name",
    what: "Every link has an accessible name from its text, an image alternative, a label or a title.",
    severity: "fail",
    tag: "STANDARD",
    criteria: ["2.4.4", "4.1.2"],
    fix: "Put the link's purpose in its text, or in the alt of the image inside it.",
    source: WCAG("link-purpose-in-context", "Understanding 2.4.4 Link Purpose (In Context)"),
    runs: "static",
  },
  {
    id: "button_name",
    group: "people",
    title: "Buttons have a name and are not nested",
    what: "Every button has an accessible name, and no control sits inside another control.",
    severity: "fail",
    tag: "STANDARD",
    criteria: ["4.1.2"],
    fix: "Give the button text, or a label when it is an icon. Take controls out of other controls.",
    source: WCAG("name-role-value", "Understanding 4.1.2 Name, Role, Value"),
    runs: "static",
  },
  {
    id: "form_labels",
    group: "people",
    title: "Form fields have labels",
    what: "Every text field, select, textarea, checkbox and radio has a label, a wrapping label, or an ARIA label.",
    severity: "fail",
    tag: "STANDARD",
    criteria: ["1.3.1", "3.3.2", "4.1.2"],
    fix: "Add a visible label element tied to the field with for and id.",
    source: WCAG("labels-or-instructions", "Understanding 3.3.2 Labels or Instructions"),
    runs: "static",
  },
  {
    id: "autocomplete",
    group: "people",
    title: "Fields about the person say what they collect",
    what: "Fields that look like they collect the person's own details (email, phone, name, address, card, birthday, credentials) carry a valid autocomplete token. Which fields look that way is a heuristic, so a missing token needs review.",
    severity: "needs_review",
    tag: "STANDARD",
    criteria: ["1.3.5"],
    fix: "Add autocomplete with the matching token from the HTML list: email, tel, given-name, family-name, street-address, postal-code, cc-number, bday, username, new-password or current-password.",
    source: WCAG("identify-input-purpose", "Understanding 1.3.5 Identify Input Purpose"),
    runs: "static",
  },
  {
    id: "referenced_ids",
    group: "people",
    title: "Referenced ids exist and are unique",
    what: "Ids named by for, aria-labelledby, aria-describedby, aria-controls and the other ARIA references point at exactly one element. A duplicate id nothing points at is not reported: WCAG 2.2 removed that rule.",
    severity: "fail",
    tag: "STANDARD",
    criteria: ["4.1.2"],
    fix: "Make the referenced id unique, or point the attribute at the right element.",
    source: WCAG("name-role-value", "Understanding 4.1.2 Name, Role, Value"),
    runs: "static",
  },
  {
    id: "viewport_zoom",
    group: "people",
    title: "Zoom is not blocked",
    what: "The viewport meta tag does not disable scaling or cap it under 2.",
    severity: "fail",
    tag: "STANDARD",
    criteria: ["1.4.4"],
    fix: "Remove user-scalable=no and maximum-scale from the viewport meta tag.",
    source: WCAG("resize-text", "Understanding 1.4.4 Resize Text"),
    runs: "static",
  },
  {
    id: "table_headers",
    group: "people",
    title: "Data tables have header cells",
    what: "A table with at least two rows and two columns, not marked presentational, has header cells.",
    severity: "fail",
    tag: "STANDARD",
    criteria: ["1.3.1"],
    fix: "Mark the header row or column with th cells and a scope. Mark a layout table with role=\"presentation\".",
    source: WCAG("info-and-relationships", "Understanding 1.3.1 Info and Relationships"),
    runs: "static",
  },
  {
    id: "bypass",
    group: "people",
    title: "There is a way past repeated blocks",
    what: "A skip link, a main landmark or headings. As advice: one main landmark, and navigation regions with distinct names when there are several.",
    severity: "fail",
    tag: "STANDARD",
    criteria: ["2.4.1"],
    fix: "Wrap the main content in a main element and add a skip link at the top of the page.",
    source: WCAG("bypass-blocks", "Understanding 2.4.1 Bypass Blocks"),
    runs: "static",
  },
  {
    id: "frame_title",
    group: "people",
    title: "Frames have a title",
    what: "Every iframe has a title attribute or an ARIA label.",
    severity: "fail",
    tag: "STANDARD",
    criteria: ["4.1.2"],
    fix: "Add a title to the iframe that says what it contains.",
    source: WCAG("name-role-value", "Understanding 4.1.2 Name, Role, Value"),
    runs: "static",
  },
  {
    id: "aria_valid",
    group: "people",
    title: "ARIA roles and attributes are valid",
    what: "Role values exist, ARIA attributes exist, roles that require a state have it, and nothing focusable is hidden from assistive technology.",
    severity: "fail",
    tag: "STANDARD",
    criteria: ["4.1.2"],
    fix: "Use a role and attributes from WAI-ARIA 1.2; add the required state; do not hide focusable content with aria-hidden.",
    source: { label: "WAI-ARIA 1.2", url: "https://www.w3.org/TR/wai-aria-1.2/", checked: CHECKED },
    runs: "static",
  },
  {
    id: "timing",
    group: "people",
    title: "Nothing refreshes or moves on its own",
    what: "No timed refresh or redirect in a meta tag, no marquee or blink. As advice: no positive tabindex, no duplicated access key.",
    severity: "fail",
    tag: "STANDARD",
    criteria: ["2.2.1", "2.2.2"],
    fix: "Remove the timed refresh (use a server redirect if needed) and the moving elements.",
    source: WCAG("timing-adjustable", "Understanding 2.2.1 Timing Adjustable"),
    runs: "static",
  },
  {
    id: "password_paste",
    group: "people",
    title: "Password fields allow paste and password managers",
    what: "A password field does not block paste and does not turn autocomplete off. One part of the criterion, so it needs review.",
    severity: "needs_review",
    tag: "STANDARD",
    criteria: ["3.3.8"],
    fix: "Allow paste, and use autocomplete=\"current-password\" or \"new-password\".",
    source: WCAG("accessible-authentication-minimum", "Understanding 3.3.8 Accessible Authentication (Minimum)"),
    runs: "static",
  },
];

export const RENDERED_RULES: A11yRuleMeta[] = [
  {
    id: "axe",
    group: "people",
    title: "axe-core rules for WCAG 2.0, 2.1 and 2.2 at level A and AA",
    what: "Every axe-core rule under those tags, with target size enabled; each result mapped to its criterion.",
    severity: "fail",
    tag: "STANDARD",
    criteria: [],
    fix: "Follow the help text of each result.",
    source: AXE,
    runs: "rendered",
  },
  {
    id: "contrast",
    group: "people",
    title: "Text has enough contrast",
    what: "Text against its background at 4.5 to 1, or 3 to 1 for large text, from computed colours.",
    severity: "fail",
    tag: "STANDARD",
    criteria: ["1.4.3"],
    fix: "Darken the text or lighten the background until the ratio is met.",
    source: WCAG("contrast-minimum", "Understanding 1.4.3 Contrast (Minimum)"),
    runs: "rendered",
  },
  {
    id: "target_size",
    group: "people",
    title: "Targets are big enough or spaced",
    what: "Interactive targets are at least 24 by 24 CSS pixels, or spaced so that 24 pixel circles do not overlap; inline links in text are exempt.",
    severity: "fail",
    tag: "STANDARD",
    criteria: ["2.5.8"],
    fix: "Give the control at least 24 pixels of height and width, or space it from its neighbours.",
    source: WCAG("target-size-minimum", "Understanding 2.5.8 Target Size (Minimum)"),
    runs: "rendered",
  },
  {
    id: "focus_visible",
    group: "people",
    title: "Focus is visible",
    what: "Every focusable element changes its outline, shadow, border or background when it receives keyboard focus. Our own test, so it needs review.",
    severity: "needs_review",
    tag: "STANDARD",
    criteria: ["2.4.7"],
    fix: "Keep the browser's focus outline, or style focus-visible with a ring that contrasts at 3 to 1.",
    source: WCAG("focus-visible", "Understanding 2.4.7 Focus Visible"),
    runs: "rendered",
  },
  {
    id: "focus_obscured",
    group: "people",
    title: "Focused elements are not hidden behind sticky bars",
    what: "While tabbing, the focused element is not fully covered by a fixed or sticky element.",
    severity: "needs_review",
    tag: "STANDARD",
    criteria: ["2.4.11"],
    fix: "Use scroll padding for sticky bars; make banners modal or close them when focus leaves.",
    source: WCAG("focus-not-obscured-minimum", "Understanding 2.4.11 Focus Not Obscured (Minimum)"),
    runs: "rendered",
  },
  {
    id: "reflow",
    group: "people",
    title: "The page reflows at 320 pixels",
    what: "At a 320 CSS pixel wide viewport the page does not scroll sideways, except for tables, charts and code in their own scroll containers.",
    severity: "fail",
    tag: "STANDARD",
    criteria: ["1.4.10"],
    fix: "Let rows wrap; give tables and code their own horizontal scroll container.",
    source: WCAG("reflow", "Understanding 1.4.10 Reflow"),
    runs: "rendered",
  },
];

export function ruleMeta(id: string): A11yRuleMeta {
  const r = PEOPLE_RULES.find((x) => x.id === id) ?? RENDERED_RULES.find((x) => x.id === id);
  if (!r) throw new Error(`Unknown accessibility rule ${id}`);
  return r;
}

const RANK: Record<A11ySeverity, number> = { fail: 3, needs_review: 2, advice: 1 };

/** Builds a result from the items found: the worst item severity wins; no items means pass. */
export function result(id: string, items: A11yItem[], note: string, extra: Partial<Pick<A11yResult, "status" | "count">> = {}): A11yResult {
  const meta = ruleMeta(id);
  let status: A11yStatus = "pass";
  if (items.length) {
    const worst = items.reduce<A11ySeverity>((acc, i) => ((RANK[i.severity ?? meta.severity] > RANK[acc] ? (i.severity ?? meta.severity) : acc)), items[0].severity ?? meta.severity);
    status = worst;
  }
  return { ...meta, status: extra.status ?? status, count: extra.count ?? items.length, items: items.slice(0, MAX_ITEMS), note };
}

export function item(el: Element, note?: string, severity?: A11ySeverity, keepText = false): A11yItem {
  return { selector: selectorFor(el), snippet: snippetFor(el, keepText), ...(note ? { note } : {}), ...(severity ? { severity } : {}) };
}

export function visible(els: Element[]): Element[] {
  return els.filter((el) => !isHiddenFromTree(el));
}

// Language tags: a 2 or 3 letter primary subtag, optional subtags (BCP 47 shape, not the registry).
// The subtags are separated by a character the subtag class excludes, so the pattern cannot backtrack
// badly; the value is capped anyway, since real tags are under 36 characters.
const LANG_RE = /^[a-z]{2,3}(-[a-z0-9]{1,8})*$/i;
const MAX_LANG = 35;

export function validLang(value: string): boolean {
  const v = value.trim();
  return v.length <= MAX_LANG && LANG_RE.test(v);
}

export function ruleLang(doc: Document): A11yResult {
  const html = doc.documentElement;
  const lang = html ? attr(html, "lang") : null;
  const items: A11yItem[] = [];
  if (!html || lang === null || !lang.trim()) items.push(item(html ?? doc.body, "no lang attribute on the root element"));
  else if (!validLang(lang)) items.push(item(html, `"${lang.slice(0, 40)}" is not a valid language tag`));
  for (const el of allElements(doc)) {
    if (el === html) continue;
    const v = attr(el, "lang");
    if (v !== null && !validLang(v)) items.push(item(el, `"${v.slice(0, 40)}" is not a valid language tag`));
  }
  return result("lang", items, items.length ? "" : `lang="${lang?.trim()}" on the root element.`);
}

export function ruleTitle(doc: Document): A11yResult {
  const title = doc.querySelector("title");
  const text = (title?.textContent ?? "").replace(/\s+/g, " ").trim();
  const items: A11yItem[] = [];
  if (!title) items.push({ selector: "head", snippet: "<head>", note: "no title element" });
  else if (!text) items.push(item(title, "the title is empty"));
  return result("title", items, items.length ? "" : `"${text.slice(0, 80)}"`);
}

export function ruleHeadings(doc: Document): A11yResult {
  const headings = visible(Array.from(doc.querySelectorAll("h1, h2, h3, h4, h5, h6, [role=heading]")));
  const items: A11yItem[] = [];
  const levels: { el: Element; level: number }[] = [];
  for (const h of headings) {
    const t = tag(h);
    const level = /^h[1-6]$/.test(t) ? Number(t[1]) : Number(attr(h, "aria-level") ?? 2);
    const text = textAlternative(h).replace(/\s+/g, " ").trim();
    if (!text) items.push(item(h, "empty heading"));
    levels.push({ el: h, level });
  }
  const h1s = levels.filter((l) => l.level === 1);
  if (h1s.length === 0 && headings.length) items.push(item(headings[0], "no level-1 heading; the first heading is level " + levels[0].level));
  if (h1s.length > 1) for (const h of h1s.slice(1)) items.push(item(h.el, `a second level-1 heading (${h1s.length} in total)`, undefined, true));
  let prev = 0;
  for (const l of levels) {
    if (prev && l.level > prev + 1) items.push(item(l.el, `level ${l.level} after level ${prev}`, undefined, true));
    prev = l.level;
  }
  const note = items.length ? "" : headings.length ? `${headings.length} heading${headings.length === 1 ? "" : "s"}, ${h1s.length} at level 1, no skipped level.` : "No headings on the page.";
  if (!headings.length) items.push({ selector: "body", snippet: "<body>", note: "no headings at all" });
  return result("headings", items, note);
}

const SUSPICIOUS_ALT = /^(image|img|photo|picture|icon|logo|graphic|banner|untitled|spacer|\d+)$|\.(png|jpe?g|gif|webp|svg|avif|bmp)$/i;

export function ruleImageAlt(doc: Document): A11yResult {
  const items: A11yItem[] = [];
  for (const img of visible(Array.from(doc.querySelectorAll("img")))) {
    const role = explicitRole(img);
    if (role === "presentation" || role === "none") continue;
    const alt = attr(img, "alt");
    const named = Boolean(attr(img, "aria-label")?.trim() || attr(img, "aria-labelledby")?.trim());
    if (alt === null && !named) items.push(item(img, "no alt attribute"));
    else if (alt && SUSPICIOUS_ALT.test(alt.trim())) items.push(item(img, `alt "${alt.trim().slice(0, 40)}" looks like a file name or a placeholder`, "needs_review"));
  }
  for (const input of visible(Array.from(doc.querySelectorAll('input[type="image" i]')))) {
    if (!accessibleName(input).name) items.push(item(input, "image input with no alt or label"));
  }
  for (const area of visible(Array.from(doc.querySelectorAll("area[href]")))) {
    if (!accessibleName(area).name) items.push(item(area, "image map area with no alt"));
  }
  for (const svg of visible(Array.from(doc.querySelectorAll('svg[role="img"]')))) {
    if (!accessibleName(svg).name) items.push(item(svg, "inline graphic marked as an image with no name"));
  }
  const total = doc.querySelectorAll("img").length;
  return result("image_alt", items, items.length ? "" : total ? `${total} image${total === 1 ? "" : "s"}, every one with an alternative.` : "No images.");
}

export function ruleLinkName(doc: Document): A11yResult {
  const items: A11yItem[] = [];
  // Image map areas are reported once, under the image rule.
  const links = visible(Array.from(doc.querySelectorAll('a[href], [role="link"]')));
  for (const a of links) {
    if (!accessibleName(a).name) items.push(item(a, "no accessible name"));
  }
  return result("link_name", items, items.length ? "" : `${links.length} link${links.length === 1 ? "" : "s"}, every one named.`);
}

export function ruleButtonName(doc: Document): A11yResult {
  const items: A11yItem[] = [];
  const buttons = visible(Array.from(doc.querySelectorAll('button, input[type="button" i], input[type="submit" i], input[type="reset" i], [role="button"], summary')));
  for (const b of buttons) {
    if (!accessibleName(b).name) items.push(item(b, "no accessible name"));
  }
  for (const el of visible(allElements(doc).filter(isInteractive))) {
    const inner = Array.from(el.querySelectorAll("a[href], button, input, select, textarea, [role=button], [role=link], [tabindex]")).filter((c) => isInteractive(c) && attr(c, "tabindex") !== "-1");
    if (inner.length) items.push(item(el, `a ${computedRole(inner[0]) ?? tag(inner[0])} inside this ${computedRole(el) ?? tag(el)}`));
  }
  return result("button_name", items, items.length ? "" : `${buttons.length} button${buttons.length === 1 ? "" : "s"}, every one named.`);
}

const FIELD_SELECTOR = 'input, select, textarea, [role="textbox"], [role="combobox"], [role="listbox"], [role="searchbox"], [role="spinbutton"], [role="slider"], [role="checkbox"], [role="radio"], [role="switch"]';
const NON_FIELD_TYPES = new Set(["hidden", "button", "submit", "reset", "image"]);

export function fields(doc: Document): Element[] {
  return visible(Array.from(doc.querySelectorAll(FIELD_SELECTOR))).filter((el) => tag(el) !== "input" || !NON_FIELD_TYPES.has((attr(el, "type") ?? "text").toLowerCase()));
}

export function ruleFormLabels(doc: Document): A11yResult {
  const items: A11yItem[] = [];
  const all = fields(doc);
  for (const f of all) {
    const name = accessibleName(f);
    if (!name.name) items.push(item(f, "no label"));
    else if (name.from === "placeholder") items.push(item(f, "only a placeholder names it, and placeholders disappear when typing", "needs_review"));
  }
  return result("form_labels", items, items.length ? "" : all.length ? `${all.length} field${all.length === 1 ? "" : "s"}, every one labelled.` : "No form fields.");
}

const AUTOFILL_FIELDS = new Set([
  "name", "honorific-prefix", "given-name", "additional-name", "family-name", "honorific-suffix", "nickname", "username", "new-password",
  "current-password", "one-time-code", "organization-title", "organization", "street-address", "address-line1", "address-line2",
  "address-line3", "address-level4", "address-level3", "address-level2", "address-level1", "country", "country-name", "postal-code",
  "cc-name", "cc-given-name", "cc-additional-name", "cc-family-name", "cc-number", "cc-exp", "cc-exp-month", "cc-exp-year", "cc-csc",
  "cc-type", "transaction-currency", "transaction-amount", "language", "bday", "bday-day", "bday-month", "bday-year", "sex", "url",
  "photo", "tel", "tel-country-code", "tel-national", "tel-area-code", "tel-local", "tel-local-prefix", "tel-local-suffix",
  "tel-extension", "email", "impp",
]);
const CONTACT_TYPES = new Set(["home", "work", "mobile", "fax", "pager"]);

/** The HTML autofill grammar: [section-*] [shipping|billing] [home|work|mobile|fax|pager] field [webauthn]; or on/off. */
export function validAutocomplete(value: string): boolean {
  const tokens = value.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!tokens.length) return false;
  if (tokens.length === 1 && (tokens[0] === "on" || tokens[0] === "off")) return true;
  let i = 0;
  if (tokens[i]?.startsWith("section-")) i += 1;
  if (tokens[i] === "shipping" || tokens[i] === "billing") i += 1;
  let contact = false;
  if (tokens[i] && CONTACT_TYPES.has(tokens[i])) {
    contact = true;
    i += 1;
  }
  const field = tokens[i];
  if (!field || !AUTOFILL_FIELDS.has(field)) return false;
  if (contact && !/^(tel|email|impp)/.test(field)) return false;
  i += 1;
  if (tokens[i] === "webauthn") i += 1;
  return i === tokens.length;
}

const USER_INFO = /e-?mail|phone|tel|mobile|first.?name|last.?name|full.?name|surname|given|family|zip|postal|post.?code|street|address|city|country|card.?number|cvv|cvc|expir|birth|bday|dob|user.?name|password|company|organi[sz]ation/i;

/** Why a field looks like it collects the person's own details, or null. */
export function userInfoReason(el: Element): string | null {
  const type = (attr(el, "type") ?? "").toLowerCase();
  if (type === "email" || type === "tel" || type === "password") return `type="${type}"`;
  if (type === "search") return null;
  for (const name of ["name", "id", "placeholder"]) {
    const v = attr(el, name);
    if (v && USER_INFO.test(v)) return `${name}="${v.slice(0, 40)}"`;
  }
  const label = labelsFor(el).map((l) => textAlternative(l)).join(" ").trim();
  if (label && USER_INFO.test(label)) return `label "${label.slice(0, 40)}"`;
  return null;
}

export function ruleAutocomplete(doc: Document): A11yResult {
  const items: A11yItem[] = [];
  let checked = 0;
  for (const f of fields(doc)) {
    if (tag(f) === "input" && ["checkbox", "radio", "search", "file", "range", "color"].includes((attr(f, "type") ?? "").toLowerCase())) continue;
    const ac = attr(f, "autocomplete");
    if (ac !== null && ac.trim() && !validAutocomplete(ac)) {
      items.push(item(f, `autocomplete="${ac.slice(0, 40)}" is not a valid token`, "fail"));
      continue;
    }
    const reason = userInfoReason(f);
    if (!reason) continue;
    checked += 1;
    if (ac === null || !ac.trim() || ac.trim().toLowerCase() === "on") items.push(item(f, `looks like a field about the person (${reason}) with no autocomplete token`, "needs_review"));
  }
  const note = items.length ? "" : checked ? `${checked} field${checked === 1 ? "" : "s"} about the person, every one with a token.` : "No field that looks like it collects the person's details.";
  return result("autocomplete", items, note);
}

const ID_REFS = ["for", "aria-labelledby", "aria-describedby", "aria-controls", "aria-owns", "aria-activedescendant", "aria-details", "aria-errormessage", "aria-flowto"];

export function ruleReferencedIds(doc: Document): A11yResult {
  const counts = new Map<string, number>();
  for (const el of Array.from(doc.querySelectorAll("[id]"))) {
    const id = attr(el, "id") ?? "";
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  const items: A11yItem[] = [];
  let refs = 0;
  for (const el of allElements(doc)) {
    for (const name of ID_REFS) {
      if (name === "for" && tag(el) !== "label") continue;
      const v = attr(el, name);
      if (v === null || !v.trim()) continue;
      for (const id of new Set(v.trim().split(/\s+/))) {
        refs += 1;
        const n = counts.get(id) ?? 0;
        if (n === 0) items.push(item(el, `${name} points at "${id}", which no element has`));
        else if (n > 1) items.push(item(el, `${name} points at "${id}", which ${n} elements share`));
      }
    }
  }
  return result("referenced_ids", items, items.length ? "" : `${refs} id reference${refs === 1 ? "" : "s"}, every one resolving to one element.`);
}

export function ruleViewportZoom(doc: Document): A11yResult {
  const items: A11yItem[] = [];
  for (const meta of Array.from(doc.querySelectorAll('meta[name="viewport" i]'))) {
    const content = (attr(meta, "content") ?? "").toLowerCase().replace(/\s+/g, "");
    const scalable = /user-scalable=(no|0)/.exec(content);
    const max = /maximum-scale=([\d.]+)/.exec(content);
    if (scalable) items.push(item(meta, "user-scalable=no blocks pinch zoom"));
    else if (max && Number(max[1]) < 2) items.push(item(meta, `maximum-scale=${max[1]} caps zoom`));
  }
  return result("viewport_zoom", items, items.length ? "" : "The viewport meta tag leaves zoom alone.");
}

export function ruleTableHeaders(doc: Document): A11yResult {
  const items: A11yItem[] = [];
  let data = 0;
  for (const table of visible(Array.from(doc.querySelectorAll("table")))) {
    const role = explicitRole(table);
    if (role === "presentation" || role === "none") continue;
    const rows = Array.from(table.querySelectorAll("tr")).filter((r) => r.closest("table") === table);
    const cols = Math.max(0, ...rows.map((r) => Array.from(r.children).filter((c) => tag(c) === "td" || tag(c) === "th").length));
    if (rows.length < 2 || cols < 2) continue;
    data += 1;
    const headers = table.querySelectorAll('th, [role="columnheader"], [role="rowheader"]').length;
    if (!headers) items.push(item(table, `${rows.length} rows by ${cols} columns with no header cell`));
  }
  return result("table_headers", items, items.length ? "" : data ? `${data} data table${data === 1 ? "" : "s"}, every one with headers.` : "No data tables.");
}

export function ruleBypass(doc: Document): A11yResult {
  const items: A11yItem[] = [];
  const mains = visible(Array.from(doc.querySelectorAll('main, [role="main"]')));
  const headings = doc.querySelectorAll("h1, h2, h3, h4, h5, h6, [role=heading]").length;
  const links = Array.from(doc.querySelectorAll("a[href^='#']")).slice(0, 5);
  const skip = links.find((a) => /skip|jump|main content/i.test(textAlternative(a)) || /^#(main|content|main-content)$/i.test(attr(a, "href") ?? ""));
  if (!mains.length && !headings && !skip) items.push({ selector: "body", snippet: "<body>", note: "no skip link, no main landmark and no headings" });
  if (!mains.length) items.push({ selector: "body", snippet: "<body>", note: "no main landmark", severity: "advice" });
  if (mains.length > 1) for (const m of mains.slice(1)) items.push(item(m, `a second main landmark (${mains.length} in total)`, "advice"));
  const navs = visible(Array.from(doc.querySelectorAll('nav, [role="navigation"]')));
  if (navs.length > 1) {
    const names = navs.map((n) => accessibleName(n).name);
    const seen = new Map<string, number>();
    for (const n of names) seen.set(n, (seen.get(n) ?? 0) + 1);
    navs.forEach((n, i) => {
      if ((seen.get(names[i]) ?? 0) > 1) items.push(item(n, names[i] ? `${navs.length} navigation regions, this name is shared` : `${navs.length} navigation regions, this one has no name`, "advice"));
    });
  }
  const how = [skip ? "a skip link" : "", mains.length === 1 ? "a main landmark" : "", headings ? `${headings} headings` : ""].filter(Boolean).join(", ");
  return result("bypass", items, items.length ? "" : `Repeated blocks can be skipped with ${how}.`);
}

export function ruleFrameTitle(doc: Document): A11yResult {
  const items: A11yItem[] = [];
  const frames = visible(Array.from(doc.querySelectorAll("iframe")));
  for (const f of frames) {
    if (!attr(f, "title")?.trim() && !accessibleName(f).name) items.push(item(f, "no title"));
  }
  return result("frame_title", items, items.length ? "" : frames.length ? `${frames.length} frame${frames.length === 1 ? "" : "s"}, every one titled.` : "No frames.");
}

export function ruleAriaValid(doc: Document): A11yResult {
  const items: A11yItem[] = [];
  for (const el of allElements(doc)) {
    const raw = attr(el, "role");
    if (raw !== null && raw.trim() && !explicitRole(el)) items.push(item(el, `role="${raw.trim().slice(0, 30)}" is not a WAI-ARIA role`));
    for (const a of Array.from(el.attributes)) {
      if (a.name.startsWith("aria-") && !ARIA_ATTRIBUTES.has(a.name)) items.push(item(el, `${a.name} is not a WAI-ARIA attribute`));
    }
    const role = explicitRole(el);
    if (role && REQUIRED_ATTRIBUTES[role]) {
      for (const req of REQUIRED_ATTRIBUTES[role]) {
        if (!hasAttr(el, req)) items.push(item(el, `role="${role}" needs ${req}`));
      }
    }
    if (attr(el, "aria-hidden") === "true") {
      if (tag(el) === "body") items.push(item(el, "aria-hidden on the body hides the whole page"));
      else {
        const focusable = [el, ...Array.from(el.querySelectorAll("*"))].find((c) => isFocusable(c) && attr(c, "tabindex") !== "-1");
        if (focusable) items.push(item(el, `hidden from assistive technology but contains a focusable ${tag(focusable)}`));
      }
    }
  }
  const total = doc.querySelectorAll("[role], [aria-label], [aria-labelledby], [aria-hidden], [aria-expanded]").length;
  return result("aria_valid", items, items.length ? "" : total ? `${total} element${total === 1 ? "" : "s"} with ARIA, all valid.` : "No ARIA on the page.");
}

export function ruleTiming(doc: Document): A11yResult {
  const items: A11yItem[] = [];
  for (const meta of Array.from(doc.querySelectorAll('meta[http-equiv="refresh" i]'))) {
    const delay = Number(/^\s*(\d+)/.exec(attr(meta, "content") ?? "")?.[1] ?? NaN);
    if (!Number.isNaN(delay) && delay > 0) items.push(item(meta, `refreshes or redirects after ${delay} seconds`));
  }
  for (const el of Array.from(doc.querySelectorAll("marquee, blink"))) items.push(item(el, `${tag(el)} moves on its own`));
  for (const el of Array.from(doc.querySelectorAll("[tabindex]"))) {
    const t = Number(attr(el, "tabindex"));
    if (t > 0) items.push(item(el, `tabindex="${t}" changes the focus order`, "advice"));
  }
  const keys = new Map<string, Element[]>();
  for (const el of Array.from(doc.querySelectorAll("[accesskey]"))) {
    const k = (attr(el, "accesskey") ?? "").trim().toLowerCase();
    if (k) keys.set(k, [...(keys.get(k) ?? []), el]);
  }
  for (const [k, els] of keys) if (els.length > 1) for (const el of els) items.push(item(el, `accesskey "${k}" is used ${els.length} times`, "advice"));
  return result("timing", items, items.length ? "" : "No timed refresh, no moving elements.");
}

export function rulePasswordPaste(doc: Document): A11yResult {
  const items: A11yItem[] = [];
  const pw = visible(Array.from(doc.querySelectorAll('input[type="password" i]')));
  for (const p of pw) {
    if ((attr(p, "autocomplete") ?? "").trim().toLowerCase() === "off") items.push(item(p, "autocomplete=\"off\" keeps password managers out"));
    if (hasAttr(p, "onpaste")) items.push(item(p, "an onpaste handler, which usually blocks paste"));
  }
  return result("password_paste", items, items.length ? "" : pw.length ? `${pw.length} password field${pw.length === 1 ? "" : "s"}, paste and managers allowed.` : "No password fields.");
}

export const STATIC_RULES: ((doc: Document) => A11yResult)[] = [
  ruleLang,
  ruleTitle,
  ruleHeadings,
  ruleImageAlt,
  ruleLinkName,
  ruleButtonName,
  ruleFormLabels,
  ruleAutocomplete,
  ruleReferencedIds,
  ruleViewportZoom,
  ruleTableHeaders,
  ruleBypass,
  ruleFrameTitle,
  ruleAriaValid,
  ruleTiming,
  rulePasswordPaste,
];

export function runStaticRules(doc: Document): A11yResult[] {
  return STATIC_RULES.map((rule) => rule(doc));
}
