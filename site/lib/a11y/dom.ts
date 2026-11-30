/**
 * Small DOM helpers the rules share: a short selector for the evidence line,
 * a shortened start tag, and a walk over every element.
 */
import { attr, tag } from "./aria";

const MAX_SNIPPET = 160;

/** `main > nav > a:nth-of-type(3)`, with an id when there is one. Enough for a reader to find the element. */
export function selectorFor(el: Element): string {
  const parts: string[] = [];
  if (tag(el) === "html" || tag(el) === "body") return tag(el);
  let cur: Element | null = el;
  while (cur && parts.length < 4) {
    const t = tag(cur);
    if (t === "html" || t === "body") break;
    const id = attr(cur, "id");
    if (id && /^[a-z][\w-]*$/i.test(id)) {
      parts.unshift(`${t}#${id}`);
      break;
    }
    const parent: Element | null = cur.parentElement;
    if (parent) {
      const siblings = Array.from(parent.children).filter((c) => tag(c) === t);
      parts.unshift(siblings.length > 1 ? `${t}:nth-of-type(${siblings.indexOf(cur) + 1})` : t);
    } else parts.unshift(t);
    cur = parent;
  }
  return parts.join(" > ");
}

/** The start tag with its attributes, values shortened, never the inner content. */
export function snippetFor(el: Element, keepText = false): string {
  const t = tag(el);
  const attrs = Array.from(el.attributes)
    .filter((a) => !/^(style|class|data-|on)/.test(a.name) || a.name === "onclick")
    .map((a) => {
      const v = a.value.length > 50 ? `${a.value.slice(0, 47)}...` : a.value;
      return v === "" ? a.name : `${a.name}="${v.replace(/"/g, "&quot;")}"`;
    });
  const cls = attr(el, "class");
  if (cls) attrs.push(`class="${cls.length > 30 ? `${cls.slice(0, 27)}...` : cls}"`);
  let s = `<${t}${attrs.length ? ` ${attrs.join(" ")}` : ""}>`;
  if (keepText) {
    const text = (el.textContent ?? "").replace(/\s+/g, " ").trim();
    if (text) s += `${text.length > 60 ? `${text.slice(0, 57)}...` : text}</${t}>`;
  }
  return s.length > MAX_SNIPPET ? `${s.slice(0, MAX_SNIPPET - 3)}...` : s;
}

export function allElements(root: ParentNode): Element[] {
  return Array.from(root.querySelectorAll("*"));
}
