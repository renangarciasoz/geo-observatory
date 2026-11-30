/**
 * The ARIA facts the static rules need: the roles of WAI-ARIA 1.2, its
 * states and properties, the implicit role of HTML elements, and which
 * elements count as interactive. From https://www.w3.org/TR/wai-aria-1.2/
 * and the HTML-AAM mapping (https://www.w3.org/TR/html-aam-1.0/), checked
 * 2026-11-30. Pure functions over DOM elements; works on linkedom and on
 * a browser DOM.
 */

/** Every role in WAI-ARIA 1.2 (abstract roles left out: authors must not use them). */
export const ROLES = new Set([
  "alert", "alertdialog", "application", "article", "banner", "blockquote", "button", "caption", "cell", "checkbox", "code",
  "columnheader", "combobox", "complementary", "contentinfo", "definition", "deletion", "dialog", "directory", "document",
  "emphasis", "feed", "figure", "form", "generic", "grid", "gridcell", "group", "heading", "img", "insertion", "link", "list",
  "listbox", "listitem", "log", "main", "marquee", "math", "menu", "menubar", "menuitem", "menuitemcheckbox", "menuitemradio",
  "meter", "navigation", "none", "note", "option", "paragraph", "presentation", "progressbar", "radio", "radiogroup", "region",
  "row", "rowgroup", "rowheader", "scrollbar", "search", "searchbox", "separator", "slider", "spinbutton", "status", "strong",
  "subscript", "superscript", "switch", "tab", "table", "tablist", "tabpanel", "term", "textbox", "time", "timer", "toolbar",
  "tooltip", "tree", "treegrid", "treeitem",
]);

/** The WAI-ARIA 1.2 states and properties (the two deprecated ones kept, since they are still valid). */
export const ARIA_ATTRIBUTES = new Set([
  "aria-activedescendant", "aria-atomic", "aria-autocomplete", "aria-braillelabel", "aria-brailleroledescription", "aria-busy",
  "aria-checked", "aria-colcount", "aria-colindex", "aria-colindextext", "aria-colspan", "aria-controls", "aria-current",
  "aria-describedby", "aria-description", "aria-details", "aria-disabled", "aria-dropeffect", "aria-errormessage",
  "aria-expanded", "aria-flowto", "aria-grabbed", "aria-haspopup", "aria-hidden", "aria-invalid", "aria-keyshortcuts",
  "aria-label", "aria-labelledby", "aria-level", "aria-live", "aria-modal", "aria-multiline", "aria-multiselectable",
  "aria-orientation", "aria-owns", "aria-placeholder", "aria-posinset", "aria-pressed", "aria-readonly", "aria-relevant",
  "aria-required", "aria-roledescription", "aria-rowcount", "aria-rowindex", "aria-rowindextext", "aria-rowspan",
  "aria-selected", "aria-setsize", "aria-sort", "aria-valuemax", "aria-valuemin", "aria-valuenow", "aria-valuetext",
]);

/** Required states and properties per role (WAI-ARIA 1.2 "Required States and Properties"). */
export const REQUIRED_ATTRIBUTES: Record<string, string[]> = {
  checkbox: ["aria-checked"],
  combobox: ["aria-expanded"],
  heading: ["aria-level"],
  meter: ["aria-valuenow"],
  option: ["aria-selected"],
  radio: ["aria-checked"],
  scrollbar: ["aria-controls", "aria-valuenow"],
  slider: ["aria-valuenow"],
  switch: ["aria-checked"],
};

/** Roles whose accessible name may come from their content (accname "name from content"). */
export const NAME_FROM_CONTENT = new Set([
  "button", "cell", "checkbox", "columnheader", "gridcell", "heading", "link", "menuitem", "menuitemcheckbox", "menuitemradio",
  "option", "radio", "row", "rowheader", "switch", "tab", "tooltip", "treeitem",
]);

/** Widget roles: an element with one of these is a control. */
export const WIDGET_ROLES = new Set([
  "button", "checkbox", "combobox", "link", "listbox", "menuitem", "menuitemcheckbox", "menuitemradio", "option", "radio",
  "scrollbar", "searchbox", "slider", "spinbutton", "switch", "tab", "textbox", "treeitem", "gridcell",
]);

export const LANDMARK_ROLES = new Set(["banner", "complementary", "contentinfo", "form", "main", "navigation", "region", "search"]);

export function tag(el: Element): string {
  return el.tagName.toLowerCase();
}

export function attr(el: Element, name: string): string | null {
  const v = el.getAttribute(name);
  return v === null ? null : v;
}

export function hasAttr(el: Element, name: string): boolean {
  return el.hasAttribute(name);
}

/** The first token of a role attribute that is a known role, or null. */
export function explicitRole(el: Element): string | null {
  const raw = attr(el, "role");
  if (!raw) return null;
  for (const token of raw.trim().toLowerCase().split(/\s+/)) {
    if (ROLES.has(token) || token.startsWith("doc-") || token.startsWith("graphics-")) return token;
  }
  return null;
}

const INPUT_ROLES: Record<string, string> = {
  button: "button",
  submit: "button",
  reset: "button",
  image: "button",
  checkbox: "checkbox",
  radio: "radio",
  range: "slider",
  number: "spinbutton",
  search: "searchbox",
  email: "textbox",
  tel: "textbox",
  text: "textbox",
  url: "textbox",
  password: "textbox",
};

function hasAccessibleNameAttrs(el: Element): boolean {
  return Boolean(attr(el, "aria-label")?.trim() || attr(el, "aria-labelledby")?.trim());
}

/** The implicit WAI-ARIA role of an HTML element per HTML-AAM, or null for generic and unmapped elements. */
export function implicitRole(el: Element): string | null {
  const t = tag(el);
  switch (t) {
    case "a":
    case "area":
      return hasAttr(el, "href") ? "link" : null;
    case "button":
      return "button";
    case "input": {
      const type = (attr(el, "type") ?? "text").toLowerCase();
      if (type === "hidden") return null;
      if (attr(el, "list") && ["text", "search", "email", "tel", "url", ""].includes(type)) return "combobox";
      return INPUT_ROLES[type] ?? "textbox";
    }
    case "select":
      return hasAttr(el, "multiple") || Number(attr(el, "size") ?? 0) > 1 ? "listbox" : "combobox";
    case "textarea":
      return "textbox";
    case "summary":
      return "button";
    case "details":
      return "group";
    case "dialog":
      return "dialog";
    case "img":
      return attr(el, "alt") === "" ? "presentation" : "img";
    case "svg":
      return "graphics-document";
    case "h1":
    case "h2":
    case "h3":
    case "h4":
    case "h5":
    case "h6":
      return "heading";
    case "nav":
      return "navigation";
    case "main":
      return "main";
    case "aside":
      return "complementary";
    case "header":
      return el.closest("article, aside, main, nav, section, [role]") ? null : "banner";
    case "footer":
      return el.closest("article, aside, main, nav, section, [role]") ? null : "contentinfo";
    case "form":
      return hasAccessibleNameAttrs(el) || attr(el, "title") ? "form" : null;
    case "section":
      return hasAccessibleNameAttrs(el) ? "region" : null;
    case "article":
      return "article";
    case "ul":
    case "ol":
    case "menu":
      return "list";
    case "li":
      return "listitem";
    case "table":
      return "table";
    case "thead":
    case "tbody":
    case "tfoot":
      return "rowgroup";
    case "tr":
      return "row";
    case "th":
      return attr(el, "scope") === "row" ? "rowheader" : "columnheader";
    case "td":
      return "cell";
    case "caption":
      return "caption";
    case "figure":
      return "figure";
    case "fieldset":
      return "group";
    case "progress":
      return "progressbar";
    case "meter":
      return "meter";
    case "hr":
      return "separator";
    case "option":
      return "option";
    case "iframe":
      return "document";
    case "p":
      return "paragraph";
    case "blockquote":
      return "blockquote";
    case "code":
      return "code";
    case "em":
      return "emphasis";
    case "strong":
      return "strong";
    case "time":
      return "time";
    case "search":
      return "search";
    default:
      return null;
  }
}

/** The role an agent or assistive technology sees: explicit if valid, else implicit. */
export function computedRole(el: Element): string | null {
  return explicitRole(el) ?? implicitRole(el);
}

/** Natively focusable or made interactive by the author. */
export function isInteractive(el: Element): boolean {
  const t = tag(el);
  if (t === "a" || t === "area") return hasAttr(el, "href");
  if (t === "button" || t === "select" || t === "textarea" || t === "summary") return true;
  if (t === "input") return (attr(el, "type") ?? "text").toLowerCase() !== "hidden";
  if (t === "iframe" || t === "audio" || t === "video") return hasAttr(el, "controls") || t === "iframe";
  const role = explicitRole(el);
  if (role && WIDGET_ROLES.has(role)) return true;
  if (hasAttr(el, "tabindex") && attr(el, "tabindex") !== "-1") return true;
  if (attr(el, "contenteditable") === "true" || attr(el, "contenteditable") === "") return true;
  return false;
}

/** A plain container the author wired for clicks without giving it a role. */
export function looksClickable(el: Element): string | null {
  if (hasAttr(el, "onclick")) return "onclick attribute";
  if (hasAttr(el, "tabindex") && attr(el, "tabindex") !== "-1") return `tabindex="${attr(el, "tabindex")}"`;
  if (hasAttr(el, "ng-click")) return "ng-click attribute";
  if (hasAttr(el, "@click") || hasAttr(el, "v-on:click")) return "Vue click handler";
  if (hasAttr(el, "hx-get") || hasAttr(el, "hx-post")) return "htmx request attribute";
  return null;
}

export function isFocusable(el: Element): boolean {
  if (hasAttr(el, "disabled")) return false;
  if (hasAttr(el, "tabindex")) return true;
  return isInteractive(el);
}

/** Inside an element that hides its subtree from the tree (aria-hidden or the hidden attribute). */
export function isHiddenFromTree(el: Element): boolean {
  let cur: Element | null = el;
  while (cur) {
    if (attr(cur, "aria-hidden") === "true" || hasAttr(cur, "hidden")) return true;
    if (tag(cur) === "input" && (attr(cur, "type") ?? "").toLowerCase() === "hidden") return true;
    const style = (attr(cur, "style") ?? "").replace(/\s+/g, "").toLowerCase();
    if (style.includes("display:none") || style.includes("visibility:hidden")) return true;
    cur = cur.parentElement;
  }
  return false;
}
