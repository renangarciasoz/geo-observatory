/**
 * Things people recommend for AI visibility that our dataset did not measure.
 * They are shown in a separate block, never mixed with the action points
 * (ADR 0012). Keep every entry here so the list is easy to audit.
 *
 * `signal` names a cheap detection from lib/extract.ts. Items without one show
 * "not checked". No targets, no priorities.
 */
import type { PageSignals } from "./checkTypes";

export const NOT_MEASURED = "Not measured in our 23k-page dataset.";

export interface UnprovenItem {
  id: string;
  title: string;
  /** Why people suggest it, one line. */
  why: string;
  /** Which detected signal to show, if any. */
  signal?: keyof PageSignals;
  /** Label for the detected state. */
  detectedLabel?: { yes: string; no: string };
}

export const UNPROVEN: UnprovenItem[] = [
  {
    id: "schema",
    title: "Structured data (schema.org, JSON-LD)",
    why: "People suggest it because it labels the page type, author and date for machines.",
    signal: "json_ld",
    detectedLabel: { yes: "JSON-LD found", no: "No JSON-LD found" },
  },
  {
    id: "updated",
    title: "A visible or declared updated date",
    why: "People suggest it because engines are assumed to prefer fresh pages.",
    signal: "dated",
    detectedLabel: { yes: "A date element or modified-time tag found", no: "No date element or modified-time tag found" },
  },
  {
    id: "author",
    title: "Author information",
    why: "People suggest it as a trust signal, often under the E-E-A-T label.",
    signal: "author",
    detectedLabel: { yes: "Author markup found", no: "No author markup found" },
  },
  {
    id: "speed",
    title: "Page speed",
    why: "People suggest it because slow pages are harder to crawl in time.",
  },
  {
    id: "js",
    title: "Content rendered by JavaScript",
    why: "People warn against it because plain crawlers see an empty page.",
    signal: "js_rendered",
    detectedLabel: { yes: "Looks JavaScript-rendered", no: "Readable without JavaScript" },
  },
  {
    id: "llms",
    title: "An llms.txt file",
    why: "People suggest it as a plain-text guide for language models. No major engine has said it reads one.",
    signal: "llms_txt",
    detectedLabel: { yes: "/llms.txt answers on this host", no: "No /llms.txt on this host" },
  },
];
