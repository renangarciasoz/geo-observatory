// Talks to the running checker (the site's /api/check) for the static
// results, and merges them with a browser run (render.mjs) when asked.
// Shared by the command line check and the local MCP server. BASE_URL picks
// the checker: the production site by default, or a local `npm run dev`.
import { renderPage } from "./render.mjs";

export const BASE_URL = (process.env.BASE_URL ?? "https://www.geo-observatory.com").replace(/\/$/, "");
const UA = "geo-observatory-a11y-check";

export async function checkUrl(url) {
  const res = await fetch(`${BASE_URL}/api/check?url=${encodeURIComponent(url)}`, { headers: { "user-agent": UA } });
  const body = await res.json();
  if (!body.ok) throw new Error(`The checker could not fetch the page: ${body.error.code} ${body.error.message}`);
  if (!body.a11y) throw new Error("The checker at that address does not return accessibility results.");
  return body;
}

export async function checkHtml(html, { rendered = false, title = "" } = {}) {
  const res = await fetch(`${BASE_URL}/api/check`, { method: "POST", headers: { "content-type": "application/json", "user-agent": UA }, body: JSON.stringify({ draft: html, title, rendered }) });
  const body = await res.json();
  if (!body.ok) throw new Error(`The checker refused the HTML: ${body.error.code} ${body.error.message}`);
  if (!body.a11y) throw new Error("The checker at that address does not return accessibility results.");
  return body;
}

/**
 * The full accessibility picture of a URL. Static: one call to the checker.
 * Rendered: the same, plus the DOM after JavaScript through the same static
 * rules (labelled "from the HTML after JavaScript"), the computed tree from
 * Playwright, the browser People rules, and WebMCP after load.
 */
export async function checkAccessibility(url, { render = false, waitFor = null, log = () => {} } = {}) {
  const base = await checkUrl(url);
  if (!render) return { url, people: base.a11y.people, counts: base.a11y.counts, agents: base.a11y.agents, tree: base.a11y.tree, notChecked: base.a11y.notChecked, caveat: base.a11y.caveat, rendered: false };
  log("opening the page in Chromium");
  const r = await renderPage(url, { log, waitFor });
  const after = await checkHtml(r.html, { rendered: true, title: base.fetch.title });
  // Read comes from the real request; Act and Declare from the rendered DOM; the tree is the computed one.
  const agents = after.a11y.agents
    ? { ...after.a11y.agents, read: base.a11y.agents.read, act: after.a11y.agents.act.map((x) => (x.id === "act_names" ? computedNames(r.tree, x) : x)), declare: after.a11y.agents.declare.map((x) => (x.id === "declare_webmcp" ? webmcpResult(r.webmcp, x) : x)) }
    : base.a11y.agents;
  if (agents) {
    const tally = (rules) => ({ pass: rules.filter((x) => x.status === "pass").length, total: rules.length });
    agents.tally = { read: tally(agents.read), act: tally(agents.act), declare: tally(agents.declare) };
    agents.line = `Read ${agents.tally.read.pass} of ${agents.tally.read.total} · Act ${agents.tally.act.pass} of ${agents.tally.act.total} · Declare ${agents.tally.declare.pass} of ${agents.tally.declare.total}`;
  }
  const people = [...base.a11y.people.filter((x) => x.status !== "not_checked" && x.runs !== "rendered"), ...r.people];
  return { url, people, counts: base.a11y.counts, agents, tree: r.tree, staticTree: base.a11y.tree, notChecked: base.a11y.notChecked, caveat: base.a11y.caveat, rendered: true };
}

/** The names rule over the computed tree instead of the markup. */
function computedNames(tree, staticResult) {
  const items = tree.nodes.filter((n) => n.interactive && !n.name).map((n) => ({ selector: "", snippet: `- ${n.role} ""`, note: "no name in the computed tree" }));
  const status = items.length ? "fail" : "pass";
  return { ...staticResult, status, count: tree.unnamedCount, items: items.slice(0, 25), note: items.length ? "" : `${tree.interactiveCount} control${tree.interactiveCount === 1 ? "" : "s"} in the computed tree, every one with a role and a name.`, basis: "computed" };
}

/** WebMCP after load: the API object, and the tools when the page lets us list them. */
function webmcpResult(w, staticResult) {
  if (w.api === "none") {
    return { ...staticResult, status: staticResult.status === "pass" ? "pass" : "none", count: 0, items: [], note: `${staticResult.status === "pass" ? staticResult.note + " " : ""}No modelContext object after load in Chromium with the WebMCP testing flag: nothing registered by script, or the browser does not expose it.`, basis: "computed" };
  }
  if (w.tools.length) {
    return { ...staticResult, status: "pass", count: w.tools.length, items: w.tools.map((t) => ({ selector: w.api, snippet: `tool "${t.name}": ${t.description}`, note: "registered after load" })), note: "", basis: "computed" };
  }
  return { ...staticResult, status: staticResult.status === "pass" ? "pass" : "needs_review", count: 0, items: [{ selector: w.api, snippet: `${w.api} is present after load`, note: w.enumerable ? "it lists no tools" : "the page cannot list its own tools; Chrome DevTools (Application panel) shows them" }], note: "", basis: "computed" };
}
