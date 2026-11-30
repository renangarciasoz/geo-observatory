// Dogfooding (docs/accessibility.md): the site's own accessibility checks,
// People and Agents, with the browser rules, on five pages of a built copy.
//   ALLOW_LOCAL_TARGETS=1 npm start            (another terminal, after npm run build)
//   ALLOW_LOCAL_TARGETS=1 npm run a11y:ci      [BASE_URL=http://localhost:3000]
// Fails on any STANDARD rule with status "fail". "Needs review", "advice",
// "none found" and every EXPERIMENT rule are listed, never failed. On GitHub
// Actions the list goes to the job summary. The flag lets the checker fetch
// its own loopback host; it is never set in production.
import { appendFileSync } from "node:fs";
import { BASE_URL, checkAccessibility } from "./lib/checker.mjs";

const PAGES = [
  { path: "/", name: "home" },
  { path: "/posts", name: "posts index" },
  { path: "/posts/length", name: "a post" },
  { path: `/check?url=${encodeURIComponent(`${BASE_URL}/methodology`)}`, name: "a result page", waitFor: "[data-results]" },
  { path: "/site", name: "site check" },
];

const failures = [];
const reviews = [];
const lines = [];
for (const p of PAGES) {
  const url = `${BASE_URL}${p.path}`;
  let r;
  try {
    r = await checkAccessibility(url, { render: true, waitFor: p.waitFor ?? null, log: (m) => console.error(`${p.name}: ${m}`) });
  } catch (err) {
    failures.push({ page: p.name, rule: "the check itself", detail: err instanceof Error ? err.message : String(err) });
    continue;
  }
  const all = [...r.people, ...(r.agents ? [...r.agents.read, ...r.agents.act, ...r.agents.declare] : [])];
  for (const rule of all) {
    const where = `${p.name} (${p.path.length > 40 ? `${p.path.slice(0, 40)}...` : p.path})`;
    const detail = (rule.items ?? []).slice(0, 5).map((i) => `${i.selector ? `${i.selector}: ` : ""}${i.snippet}${i.note ? ` (${i.note})` : ""}`).join("; ");
    if (rule.status === "fail" && rule.tag === "STANDARD") failures.push({ page: where, rule: rule.title, detail, basis: rule.basis });
    else if (rule.status === "fail" || rule.status === "needs_review") reviews.push({ page: where, rule: rule.title, status: rule.status, tag: rule.tag, detail, basis: rule.basis });
  }
  lines.push(`${p.name}: People ${r.people.filter((x) => x.status === "fail").length} failing · ${r.agents?.line ?? "no agents result"} · tree ${r.tree.interactiveCount} controls, ${r.tree.unnamedCount} without a name (${r.tree.kind})`);
}

const summary = [];
summary.push("## Accessibility dogfooding", "", ...lines.map((l) => `- ${l}`), "");
if (failures.length) {
  summary.push(`### ${failures.length} STANDARD failure${failures.length === 1 ? "" : "s"}`, "", "| Page | Rule | Evidence |", "| --- | --- | --- |");
  for (const f of failures) summary.push(`| ${f.page} | ${f.rule}${f.basis ? ` (${f.basis})` : ""} | ${f.detail.replace(/\|/g, "\\|").slice(0, 300)} |`);
  summary.push("");
}
if (reviews.length) {
  summary.push(`### ${reviews.length} to review (not failed)`, "", "| Page | Rule | Status | Evidence |", "| --- | --- | --- | --- |");
  for (const v of reviews) summary.push(`| ${v.page} | ${v.rule}${v.tag === "EXPERIMENT" ? " (experiment)" : ""} | ${v.status} | ${v.detail.replace(/\|/g, "\\|").slice(0, 300)} |`);
  summary.push("");
}
const text = summary.join("\n");
console.log(text);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${text}\n`);
process.exit(failures.length ? 1 : 0);
