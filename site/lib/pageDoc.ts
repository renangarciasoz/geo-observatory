/**
 * Reads the few facts the blocker rules need from the raw server HTML.
 * Booleans, counts and attribute values only; the HTML is parsed and dropped.
 */
import { parseHTML } from "linkedom";
import type { BlockerInput } from "./blockers";
import { getText } from "./features";

const MAX_ATTR_ELEMENTS = 3000;

export function blockerDoc(html: string): BlockerInput["doc"] {
  const { document } = parseHTML(html);
  const attr = (el: Element, name: string) => el.getAttribute(name) ?? "";
  const metaRobots = Array.from(document.querySelectorAll('meta[name="robots"], meta[name="googlebot"], meta[name="bingbot"]'))
    .map((el) => attr(el as Element, "content").trim())
    .filter(Boolean);
  const canonical = document.querySelector('link[rel="canonical"]')?.getAttribute("href")?.trim() || null;
  const title = document.querySelector("title")?.textContent ?? null;
  const jsonLd = Array.from(document.querySelectorAll('script[type="application/ld+json"]')).map((el) => (el.textContent ?? "").slice(0, 20_000));
  const withAttrs = Array.from(document.querySelectorAll("[class], [id]")).slice(0, MAX_ATTR_ELEMENTS);
  const classAndIds = withAttrs
    .map((el) => `${attr(el as Element, "class")} ${attr(el as Element, "id")}`)
    .join(" ")
    .toLowerCase();
  const body = (document.body ?? document) as unknown as Node;
  return {
    metaRobots,
    canonical,
    title,
    h1Count: document.querySelectorAll("h1").length,
    scriptCount: document.querySelectorAll("script").length,
    jsonLd,
    classAndIds,
    bodyText: getText(body),
  };
}
