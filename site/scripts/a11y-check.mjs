// Accessibility check of one page, for people and for agents (docs/accessibility.md, ADR 0025).
//   npm run a11y -- https://example.com/page            static rules, through the checker's API
//   npm run a11y -- https://example.com/page --render   plus the browser: axe-core (WCAG 2.0, 2.1, 2.2 A and AA,
//                                                        target size on), focus visible, focus not obscured, reflow
//                                                        at 320 px; the Act rules on the DOM after JavaScript; the
//                                                        computed accessibility tree; WebMCP after load
//   npm run a11y -- <url> --json                          the whole result as JSON
// The static rules come from the running checker (BASE_URL, default the
// production site), so the result is the same one the results page shows.
// The browser runs here, on your machine (scripts/lib/render.mjs).
// Exit code 1 when any rule fails (needs review, advice and none found do not fail).
import { checkAccessibility } from "./lib/checker.mjs";
import { treeLines } from "./lib/render.mjs";

const args = process.argv.slice(2);
const url = args.find((a) => a.startsWith("http"));
const render = args.includes("--render");
const json = args.includes("--json");
if (!url) {
  console.error("Usage: npm run a11y -- <url> [--render] [--json] [BASE_URL=http://localhost:3000]");
  process.exit(2);
}

const STATUS = { fail: "FAIL", needs_review: "REVIEW", advice: "advice", pass: "ok", none: "none", not_checked: "skip" };
const BASIS = { html: "from the HTML", "rendered-html": "from the HTML after JavaScript", computed: "computed by a browser" };

let result;
try {
  result = await checkAccessibility(url, { render, log: (m) => console.error(m) });
} catch (err) {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
}

if (json) {
  console.log(JSON.stringify(result, null, 2));
} else {
  console.log(`${url}\n`);
  const print = (r) => {
    console.log(`${STATUS[r.status].padEnd(7)} ${r.title}${r.criteria?.length ? `  [${r.criteria.join(", ")}]` : ""}${r.count ? `  ${r.count} element${r.count === 1 ? "" : "s"}` : ""}${r.basis ? `  (${BASIS[r.basis]})` : ""}${r.tag === "EXPERIMENT" ? "  not proven" : ""}`);
    for (const it of (r.items ?? []).slice(0, 8)) console.log(`        ${it.selector ? `${it.selector}  ` : ""}${it.snippet}${it.note ? `  (${it.note})` : ""}`);
    if (r.status === "fail" || r.status === "needs_review") {
      if (r.fix) console.log(`        fix: ${r.fix}`);
    } else if (r.note) console.log(`        ${r.note}`);
    if (r.source) console.log(`        source: ${r.source.url}`);
  };
  console.log("PEOPLE");
  for (const r of result.people.filter((x) => x.status !== "pass" && x.status !== "not_checked")) print(r);
  console.log(`ok      ${result.people.filter((x) => x.status === "pass").map((x) => x.title).join(", ") || "none"}`);
  const skipped = result.people.filter((x) => x.status === "not_checked");
  if (skipped.length) console.log(`skip    ${skipped.map((x) => x.title).join(", ")}\n        run again with --render to include them`);
  if (result.agents) {
    console.log(`\nAGENTS  ${result.agents.line}\n        ${result.agents.label}`);
    for (const g of ["read", "act", "declare"]) {
      console.log(`\n${g.toUpperCase()}`);
      for (const r of result.agents[g]) print(r);
    }
  }
  console.log(`\nTREE    ${result.tree.kind === "computed" ? "computed by Chromium" : "approximate, from the HTML"}: ${result.tree.interactiveCount} controls, ${result.tree.unnamedCount} without a name`);
  console.log(treeLines(result.tree).slice(0, 40).join("\n"));
  if (result.tree.nodes.length > 40) console.log(`  ... ${result.tree.nodes.length - 40} more`);
  console.log(`\n${result.caveat.text}`);
  for (const s of result.caveat.sources) console.log(`  ${s.label} (${s.url})`);
}
const all = [...result.people, ...(result.agents ? [...result.agents.read, ...result.agents.act, ...result.agents.declare] : [])];
process.exit(all.some((r) => r.status === "fail") ? 1 : 0);
