/**
 * The level A and AA criteria no automated rule here covers, with the
 * reason. Shown collapsed under "What this doesn't check" on the results
 * page and in the PDF, so a result is never read as a conformance claim
 * (docs/accessibility.md, "What we will not check, and why").
 */
import { CRITERIA, criterion } from "./criteria";
import type { NotCheckedItem } from "./types";

const WHY: Record<string, string> = {
  "1.2.1": "Needs a person to compare the media with its alternative.",
  "1.2.2": "Needs a person to check that captions exist and match the audio.",
  "1.2.3": "Needs a person to compare the media with its description.",
  "1.2.4": "Live media cannot be checked after the fact.",
  "1.2.5": "Needs a person to judge the audio description.",
  "1.3.2": "Whether the reading order makes sense is a judgement.",
  "1.3.3": "Instructions that rely on shape or position need reading.",
  "1.3.4": "Needs a device rotated, or a person reading the CSS media queries.",
  "1.4.1": "Whether colour is the only way information is conveyed is a judgement.",
  "1.4.2": "Needs the page played to hear what starts automatically.",
  "1.4.5": "Telling text in images from decoration needs a person.",
  "1.4.11": "Which pixels identify a control is a judgement; only the focus ring is tested, in the browser.",
  "1.4.12": "Needs text spacing overrides applied in a browser and the result read.",
  "1.4.13": "Only hover-only menus are tested, in the browser; tooltips and popovers need a person.",
  "2.1.1": "Whether everything works from a keyboard needs a person tabbing through; clickable containers without a role join the Agents checks.",
  "2.1.2": "Only dialogs are tested; a trap anywhere else needs a person tabbing through.",
  "2.1.4": "Single-key shortcuts live in script a static check cannot read.",
  "2.3.1": "Flashing content needs playing and measuring.",
  "2.4.3": "Whether the focus order makes sense is a judgement; only dialogs are tested.",
  "2.4.5": "Needs the whole site: search, sitemap or navigation.",
  "2.5.1": "Gestures are in script.",
  "2.5.2": "Pointer up and down behaviour is in script.",
  "2.5.3": "Visible text against the accessible name joins the Agents checks; until then it needs a person.",
  "2.5.4": "Motion sensors are in script.",
  "2.5.7": "Whether dragging has a single-pointer alternative needs a person.",
  "3.2.1": "What happens on focus is in script.",
  "3.2.2": "What happens on input is in script.",
  "3.2.3": "Needs several pages compared.",
  "3.2.4": "Needs several pages compared.",
  "3.2.6": "Needs several pages compared for where help sits.",
  "3.3.1": "Error messages appear after submitting a form.",
  "3.3.3": "Error suggestions appear after submitting a form.",
  "3.3.4": "Needs a transaction tried end to end.",
  "3.3.7": "Needs a multi-step process tried end to end.",
  "4.1.3": "Status messages appear after an action.",
};

/** Criteria at least one rule points at, static or rendered. A test keeps it equal to what the rules declare. */
export const COVERED_CRITERIA = new Set([
  "1.1.1", "1.3.1", "1.3.5", "1.4.3", "1.4.4", "1.4.10", "2.2.1", "2.2.2", "2.4.1", "2.4.2", "2.4.4", "2.4.6", "2.4.7", "2.4.11",
  "2.5.8", "3.1.1", "3.1.2", "3.3.2", "3.3.8", "4.1.2",
]);

export const NOT_CHECKED: NotCheckedItem[] = CRITERIA.filter((c) => !COVERED_CRITERIA.has(c.id)).map((c) => ({
  criterion: criterion(c.id),
  why: WHY[c.id] ?? "Needs a person.",
}));

/** Criteria the rules cover only in part (one case of many). Said next to the list so "checked" is not read as "covered". */
export const PARTLY_CHECKED: { id: string; what: string }[] = [
  { id: "1.1.1", what: "only whether an alternative exists, not whether it is true" },
  { id: "1.3.1", what: "labels, table headers and heading order; not every relationship" },
  { id: "2.4.4", what: "only whether a link has a name, not whether it says where it goes" },
  { id: "2.4.6", what: "only empty and skipped headings, not whether they describe the section" },
  { id: "3.3.2", what: "only whether a control has a label, not whether the label helps" },
  { id: "3.3.8", what: "only password fields that block paste or password managers" },
  { id: "4.1.2", what: "names, roles and ARIA validity in the markup; states set by script need the browser" },
];
