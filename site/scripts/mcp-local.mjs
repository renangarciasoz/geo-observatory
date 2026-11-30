// The local MCP server (docs/mcp.md): two tools over stdio, no dependencies.
//   check_accessibility(url | html, render?)   People and Agents results
//   get_accessibility_tree(url, mode)           "static" (from the HTML) or "computed" (Playwright)
// Static results come from the running checker (BASE_URL, default the
// production site; set it to http://localhost:3000 for a local one).
// Rendered and computed runs open the page in Playwright's Chromium on this
// machine (scripts/lib/render.mjs). Nothing is stored anywhere.
//
// Register it in a client, for example Claude Code:
//   claude mcp add geo-observatory -- node /path/to/site/scripts/mcp-local.mjs
// The protocol is JSON-RPC 2.0 over newline-delimited stdio, as the MCP
// specification describes for the stdio transport.
import { createInterface } from "node:readline";
import { checkAccessibility, checkHtml } from "./lib/checker.mjs";
import { renderPage, treeLines } from "./lib/render.mjs";

const PROTOCOL = "2025-06-18";
const SERVER = { name: "geo-observatory-accessibility", version: "0.3.0" };

const TOOLS = [
  {
    name: "check_accessibility",
    description:
      "Accessibility checks for people (WCAG 2.2 A and AA) and for AI agents (Read, Act, Declare) on one page. Pass a url, or html for a page that is not online. render: true also runs the browser rules and reads the computed tree (slower, opens Chromium here). Results carry a tag (STANDARD or EXPERIMENT), a source and a date; nothing here is a score.",
    inputSchema: {
      type: "object",
      properties: {
        url: { type: "string", description: "The page to check (http or https)." },
        html: { type: "string", description: "Raw HTML to check instead of a URL. Read rules and the well-known probes are skipped." },
        render: { type: "boolean", description: "Also open the page in Chromium for the browser rules, the DOM after JavaScript, the computed tree and WebMCP after load.", default: false },
      },
    },
  },
  {
    name: "get_accessibility_tree",
    description:
      'The accessibility tree of a page as an agent sees it: one node per landmark, heading, image and control, as role and name. mode "static" builds it from the HTML (approximate: no CSS, no script); mode "computed" opens the page in Chromium here and returns Playwright\'s tree.',
    inputSchema: {
      type: "object",
      properties: {
        url: { type: "string", description: "The page (http or https)." },
        mode: { type: "string", enum: ["static", "computed"], default: "static" },
        interactive_only: { type: "boolean", description: "Only the controls an agent can act on.", default: false },
      },
      required: ["url"],
    },
  },
];

function text(s) {
  return { content: [{ type: "text", text: s }] };
}

function summary(result) {
  const lines = [];
  const show = (r) => `${r.status.padEnd(12)} ${r.title}${r.criteria?.length ? ` [${r.criteria.join(", ")}]` : ""}${r.count ? ` (${r.count})` : ""}${r.basis ? ` ${r.basis}` : ""}${r.tag === "EXPERIMENT" ? " not proven" : ""}`;
  lines.push(`PEOPLE ${Object.entries(result.counts).map(([k, v]) => `${k} ${v}`).join(", ")}`);
  for (const r of result.people.filter((x) => x.status !== "pass")) {
    lines.push(show(r));
    for (const it of (r.items ?? []).slice(0, 6)) lines.push(`    ${it.selector ? `${it.selector}: ` : ""}${it.snippet}${it.note ? ` (${it.note})` : ""}`);
    if (r.status === "fail" || r.status === "needs_review") lines.push(`    fix: ${r.fix}`);
  }
  if (result.agents) {
    lines.push("", `AGENTS ${result.agents.line}`, result.agents.label);
    for (const g of ["read", "act", "declare"]) {
      lines.push("", g.toUpperCase());
      for (const r of result.agents[g]) {
        lines.push(show(r));
        for (const it of (r.items ?? []).slice(0, 6)) lines.push(`    ${it.selector ? `${it.selector}: ` : ""}${it.snippet}${it.note ? ` (${it.note})` : ""}`);
        if (r.status === "fail" || r.status === "needs_review") lines.push(`    fix: ${r.fix}`);
        else if (r.note) lines.push(`    ${r.note}`);
      }
    }
  }
  lines.push("", `TREE ${result.tree.kind === "computed" ? "computed by Chromium" : "approximate, from the HTML"}: ${result.tree.interactiveCount} controls, ${result.tree.unnamedCount} without a name`);
  lines.push(...treeLines(result.tree).slice(0, 80));
  lines.push("", result.caveat.text, ...result.caveat.sources.map((s) => `  ${s.label} (${s.url})`));
  return lines.join("\n");
}

async function callTool(name, args = {}) {
  if (name === "check_accessibility") {
    if (args.html) {
      const body = await checkHtml(String(args.html), { title: "Pasted HTML" });
      const a = body.a11y;
      return text(summary({ people: a.people, counts: a.counts, agents: a.agents, tree: a.tree, caveat: a.caveat }));
    }
    if (!args.url) throw new Error("Pass a url or html.");
    return text(summary(await checkAccessibility(String(args.url), { render: Boolean(args.render) })));
  }
  if (name === "get_accessibility_tree") {
    if (!args.url) throw new Error("Pass a url.");
    const mode = args.mode === "computed" ? "computed" : "static";
    let tree;
    if (mode === "computed") tree = (await renderPage(String(args.url), { people: false })).tree;
    else tree = (await checkAccessibility(String(args.url))).tree;
    const nodes = args.interactive_only ? { ...tree, nodes: tree.nodes.filter((n) => n.interactive).map((n) => ({ ...n, depth: 0 })) } : tree;
    const label = mode === "computed" ? "Computed by Chromium (Playwright's aria snapshot)." : "Approximate, from the HTML: no CSS, no script. Use mode \"computed\" for the browser's tree.";
    return text(`${label}\n${tree.interactiveCount} controls, ${tree.unnamedCount} without a name.\n\n${treeLines(nodes).join("\n")}${tree.truncated ? `\n... ${tree.truncated} more nodes` : ""}`);
  }
  throw new Error(`Unknown tool ${name}`);
}

function reply(id, result) {
  process.stdout.write(`${JSON.stringify({ jsonrpc: "2.0", id, result })}\n`);
}
function replyError(id, code, message) {
  process.stdout.write(`${JSON.stringify({ jsonrpc: "2.0", id, error: { code, message } })}\n`);
}

const rl = createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on("line", async (line) => {
  if (!line.trim()) return;
  let msg;
  try {
    msg = JSON.parse(line);
  } catch {
    return replyError(null, -32700, "Parse error");
  }
  const { id, method, params } = msg;
  if (method === "initialize") return reply(id, { protocolVersion: params?.protocolVersion ?? PROTOCOL, capabilities: { tools: {} }, serverInfo: SERVER });
  if (method === "notifications/initialized" || method === "notifications/cancelled") return;
  if (method === "ping") return reply(id, {});
  if (method === "tools/list") return reply(id, { tools: TOOLS });
  if (method === "tools/call") {
    try {
      return reply(id, await callTool(params?.name, params?.arguments ?? {}));
    } catch (err) {
      return reply(id, { ...text(err instanceof Error ? err.message : String(err)), isError: true });
    }
  }
  if (id !== undefined) replyError(id, -32601, `Method not found: ${method}`);
});
