/**
 * A markdown twin of a page (docs/seo-geo.md, the llms.txt experiment;
 * ADR 0027's Declare audits): the rendered HTML of a page reduced to
 * headings, paragraphs, lists, links, tables and code, the way a plain text
 * reader would want it. Server only (linkedom). Nothing is stored: the route
 * fetches the page, converts it and answers.
 */
import { parseHTML } from "linkedom";

const SKIP = new Set(["script", "style", "noscript", "template", "svg", "button", "form", "nav", "aside", "input", "select", "textarea", "label", "iframe", "canvas"]);
const BLOCK = new Set(["p", "div", "section", "article", "main", "header", "footer", "figure", "figcaption", "blockquote", "pre", "ul", "ol", "li", "table", "details", "summary", "h1", "h2", "h3", "h4", "h5", "h6", "hr", "dl", "dt", "dd"]);

type El = Element;

function clean(s: string): string {
  return s.replace(/\s+/g, " ");
}

function inline(node: Node, base: string): string {
  if (node.nodeType === 3) return clean(node.nodeValue ?? "");
  if (node.nodeType !== 1) return "";
  const el = node as El;
  const tag = el.tagName.toLowerCase();
  if (SKIP.has(tag) || el.getAttribute("aria-hidden") === "true" || el.hasAttribute("hidden")) return "";
  const inner = () => Array.from(el.childNodes).map((c) => inline(c, base)).join("");
  switch (tag) {
    case "br":
      return "\n";
    case "strong":
    case "b":
      return `**${inner().trim()}**`;
    case "em":
    case "i":
      return `*${inner().trim()}*`;
    case "code":
      return `\`${inner().trim()}\``;
    case "a": {
      const href = el.getAttribute("href") ?? "";
      const text = inner().trim();
      if (!href || href.startsWith("#")) return text;
      let abs = href;
      try {
        abs = new URL(href, base).toString();
      } catch {
        abs = href;
      }
      return text ? `[${text}](${abs})` : "";
    }
    case "img": {
      const alt = clean(el.getAttribute("alt") ?? "").trim();
      return alt ? `[image: ${alt}]` : "";
    }
    case "time":
    case "span":
    case "abbr":
    case "small":
    case "sup":
    case "sub":
    case "mark":
    case "cite":
    case "q":
      return inner();
    default:
      return BLOCK.has(tag) ? block(el, base) : inner();
  }
}

function listItems(el: El, base: string, ordered: boolean, depth: number): string {
  const items = Array.from(el.children).filter((c) => c.tagName.toLowerCase() === "li");
  return items
    .map((li, i) => {
      const nested = Array.from(li.children).filter((c) => ["ul", "ol"].includes(c.tagName.toLowerCase()));
      const own = Array.from(li.childNodes)
        .filter((c) => !nested.includes(c as El))
        .map((c) => inline(c, base))
        .join("")
        .trim();
      const marker = ordered ? `${i + 1}.` : "-";
      const sub = nested.map((n) => listItems(n as El, base, n.tagName.toLowerCase() === "ol", depth + 1)).join("");
      return `${"  ".repeat(depth)}${marker} ${own}\n${sub}`;
    })
    .join("");
}

function table(el: El, base: string): string {
  const rows = Array.from(el.querySelectorAll("tr"));
  if (!rows.length) return "";
  const cells = (tr: El) => Array.from(tr.children).map((c) => inline(c, base).replace(/\|/g, "\\|").replace(/\n/g, " ").trim());
  const first = cells(rows[0]);
  const out = [`| ${first.join(" | ")} |`, `| ${first.map(() => "---").join(" | ")} |`];
  for (const tr of rows.slice(1)) out.push(`| ${cells(tr).join(" | ")} |`);
  const caption = el.querySelector("caption");
  return `${caption ? `${clean(caption.textContent ?? "").trim()}\n\n` : ""}${out.join("\n")}\n\n`;
}

function block(el: El, base: string): string {
  const tag = el.tagName.toLowerCase();
  if (SKIP.has(tag) || el.getAttribute("aria-hidden") === "true" || el.hasAttribute("hidden")) return "";
  const inner = () => Array.from(el.childNodes).map((c) => inline(c, base)).join("");
  switch (tag) {
    case "h1":
    case "h2":
    case "h3":
    case "h4":
    case "h5":
    case "h6":
      return `${"#".repeat(Number(tag[1]))} ${inner().trim()}\n\n`;
    case "p":
    case "figcaption":
    case "dt":
    case "dd":
    case "summary":
      return `${inner().trim()}\n\n`;
    case "pre":
      return `\`\`\`\n${(el.textContent ?? "").replace(/\s+$/, "")}\n\`\`\`\n\n`;
    case "blockquote":
      return `${Array.from(el.childNodes)
        .map((c) => inline(c, base))
        .join("")
        .trim()
        .split("\n")
        .map((l) => `> ${l}`)
        .join("\n")}\n\n`;
    case "ul":
      return `${listItems(el, base, false, 0)}\n`;
    case "ol":
      return `${listItems(el, base, true, 0)}\n`;
    case "table":
      return table(el, base);
    case "hr":
      return "---\n\n";
    default:
      return Array.from(el.childNodes)
        .map((c) => inline(c, base))
        .join("");
  }
}

/** The page's main content as markdown, the article first, then main, then the body. */
export function pageMarkdown(html: string, base: string): string {
  const { document } = parseHTML(html);
  const root = (document.querySelector("article") ?? document.querySelector("main") ?? document.body) as El;
  const text = block(root, base)
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return `${text}\n`;
}
