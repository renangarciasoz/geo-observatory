/**
 * A static approximation of the accessible name computation (W3C accname 1.2,
 * https://www.w3.org/TR/accname-1.2/, checked 2026-11-30), over markup only:
 *   aria-labelledby, then aria-label, then the host language label (alt,
 *   <label>, value of input buttons, caption, legend, figcaption), then the
 *   element's content for roles that take their name from content, then
 *   title and placeholder as the last resort.
 * What it cannot do without a browser: CSS generated content, display and
 * visibility from stylesheets, names of nodes added by script (ADR 0025).
 * Pure functions; works on linkedom and on a browser DOM.
 */
import { attr, computedRole, hasAttr, isHiddenFromTree, NAME_FROM_CONTENT, tag } from "./aria";

export interface NameResult {
  name: string;
  /** Where the name came from, for the evidence line. */
  from: "aria-labelledby" | "aria-label" | "label" | "alt" | "value" | "content" | "title" | "placeholder" | "caption" | "legend" | "figcaption" | "none";
}

const MAX_NAME = 200;

function clean(s: string): string {
  return s.replace(/\s+/g, " ").trim().slice(0, MAX_NAME);
}

function ownerDocument(el: Element): Document {
  return el.ownerDocument as Document;
}

/** Text of an element's subtree as a name: alt of images, names of embedded controls, text nodes; aria-hidden parts skipped. */
export function textAlternative(el: Element, depth = 0): string {
  if (depth > 40) return "";
  const parts: string[] = [];
  for (const node of Array.from(el.childNodes)) {
    if (node.nodeType === 3) {
      parts.push(node.textContent ?? "");
      continue;
    }
    if (node.nodeType !== 1) continue;
    const child = node as Element;
    if (attr(child, "aria-hidden") === "true" || hasAttr(child, "hidden")) continue;
    const t = tag(child);
    if (t === "script" || t === "style" || t === "noscript" || t === "template") continue;
    const label = attr(child, "aria-label");
    if (label && label.trim()) {
      parts.push(label);
      continue;
    }
    if (t === "img" || t === "area") {
      parts.push(attr(child, "alt") ?? "");
      continue;
    }
    if (t === "svg") {
      parts.push(child.querySelector("title")?.textContent ?? "");
      continue;
    }
    if (t === "input" && ["button", "submit", "reset"].includes((attr(child, "type") ?? "").toLowerCase())) {
      parts.push(attr(child, "value") ?? "");
      continue;
    }
    if (t === "br") {
      parts.push(" ");
      continue;
    }
    parts.push(textAlternative(child, depth + 1));
    if (t === "p" || t === "div" || t === "li" || /^h[1-6]$/.test(t)) parts.push(" ");
  }
  return parts.join("");
}

function fromLabelledby(el: Element): string | null {
  const ids = (attr(el, "aria-labelledby") ?? "").trim().split(/\s+/).filter(Boolean);
  if (!ids.length) return null;
  const doc = ownerDocument(el);
  const texts = ids
    .map((id) => doc.getElementById(id))
    .filter((e): e is HTMLElement => e !== null)
    .map((e) => {
      const own = attr(e, "aria-label");
      if (own && own.trim()) return own;
      if (tag(e) === "input" || tag(e) === "select" || tag(e) === "textarea") return attr(e, "value") ?? "";
      return textAlternative(e);
    });
  return texts.length ? clean(texts.join(" ")) : "";
}

/** The <label> elements for a form control: for="id" and the wrapping label. */
export function labelsFor(el: Element): Element[] {
  const out: Element[] = [];
  const id = attr(el, "id");
  if (id) {
    const doc = ownerDocument(el);
    for (const l of Array.from(doc.querySelectorAll("label[for]"))) {
      if (attr(l, "for") === id) out.push(l);
    }
  }
  const wrapping = el.closest("label");
  if (wrapping && !out.includes(wrapping)) out.push(wrapping);
  return out;
}

function hostLanguageName(el: Element): NameResult | null {
  const t = tag(el);
  if (t === "img" || t === "area") {
    const alt = attr(el, "alt");
    return alt === null ? null : { name: clean(alt), from: "alt" };
  }
  if (t === "input") {
    const type = (attr(el, "type") ?? "text").toLowerCase();
    if (type === "image") {
      const alt = attr(el, "alt");
      if (alt && alt.trim()) return { name: clean(alt), from: "alt" };
    }
    if (type === "button" || type === "submit" || type === "reset") {
      const value = attr(el, "value");
      if (value && value.trim()) return { name: clean(value), from: "value" };
      if (type === "submit") return { name: "Submit", from: "value" };
      if (type === "reset") return { name: "Reset", from: "value" };
    }
  }
  if (t === "input" || t === "select" || t === "textarea" || t === "meter" || t === "progress" || t === "output") {
    const labels = labelsFor(el);
    if (labels.length) {
      const text = labels.map((l) => textAlternativeExcluding(l, el)).join(" ");
      if (clean(text)) return { name: clean(text), from: "label" };
    }
  }
  if (t === "table") {
    const caption = el.querySelector("caption");
    if (caption && clean(textAlternative(caption))) return { name: clean(textAlternative(caption)), from: "caption" };
  }
  if (t === "fieldset") {
    const legend = el.querySelector("legend");
    if (legend && clean(textAlternative(legend))) return { name: clean(textAlternative(legend)), from: "legend" };
  }
  if (t === "figure") {
    const cap = el.querySelector("figcaption");
    if (cap && clean(textAlternative(cap))) return { name: clean(textAlternative(cap)), from: "figcaption" };
  }
  if (t === "svg") {
    const title = el.querySelector("title");
    if (title && clean(title.textContent ?? "")) return { name: clean(title.textContent ?? ""), from: "content" };
  }
  return null;
}

/** A wrapping label's text without the control's own value. */
function textAlternativeExcluding(label: Element, control: Element): string {
  const parts: string[] = [];
  for (const node of Array.from(label.childNodes)) {
    if (node === control) continue;
    if (node.nodeType === 3) parts.push(node.textContent ?? "");
    else if (node.nodeType === 1) {
      const child = node as Element;
      if (child === control || child.contains(control)) {
        parts.push(textAlternativeExcluding(child, control));
      } else parts.push(textAlternative(child));
    }
  }
  return parts.join("");
}

/** The accessible name of an element, as a static reading of the markup. */
export function accessibleName(el: Element): NameResult {
  if (hasAttr(el, "aria-labelledby")) {
    const n = fromLabelledby(el);
    if (n) return { name: n, from: "aria-labelledby" };
  }
  const label = attr(el, "aria-label");
  if (label && label.trim()) return { name: clean(label), from: "aria-label" };
  const host = hostLanguageName(el);
  if (host && host.name) return host;
  const role = computedRole(el);
  if (role && NAME_FROM_CONTENT.has(role)) {
    const text = clean(textAlternative(el));
    if (text) return { name: text, from: "content" };
  }
  const title = attr(el, "title");
  if (title && title.trim()) return { name: clean(title), from: "title" };
  const placeholder = attr(el, "placeholder");
  if (placeholder && placeholder.trim()) return { name: clean(placeholder), from: "placeholder" };
  return { name: "", from: "none" };
}

/** Visible text of a control (what a sighted user reads), for the label-in-name rule. */
export function visibleText(el: Element): string {
  return clean(textAlternative(el));
}

export { isHiddenFromTree };
