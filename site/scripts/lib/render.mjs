// The browser side of the accessibility checks (ADR 0025), shared by the
// command line check and the local MCP server. Runs on the user's machine
// with Playwright's Chromium: the page never goes through a server.
//
// renderPage(url) opens the page once and returns:
//   html         the DOM after JavaScript, serialised, for the static rules
//   tree         the computed accessibility tree from Playwright's aria
//                snapshot, as { role, name, depth, interactive } nodes
//   webmcp       whether document.modelContext (or the older navigator one)
//                exists after load, and the tools it lists when it can
//   people       the rendered People rules: axe-core, focus visible, focus
//                not obscured, reflow at 320 px
//
// Every request the page makes, the page itself included, is refused when
// its host is a private, loopback, link-local or metadata address, the same
// ranges as the server fetch. The check is on the host name as written, not
// on what DNS resolves it to, which is enough for a tool that runs on your
// own machine against a URL you typed.
import { createRequire } from "node:module";
import { isIP } from "node:net";

const require = createRequire(import.meta.url);

export const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const UNDERSTANDING = "https://www.w3.org/WAI/WCAG22/Understanding/";
const NAV_TIMEOUT_MS = 15_000;
export const TOTAL_TIMEOUT_MS = 30_000;
const MAX_FOCUS_STEPS = 60;
const MAX_TREE_NODES = 300;

/** Roles an agent can act on, the same set as lib/a11y/aria.ts WIDGET_ROLES plus the HTML controls. */
const INTERACTIVE_ROLES = new Set([
  "button", "checkbox", "combobox", "link", "listbox", "menuitem", "menuitemcheckbox", "menuitemradio", "option", "radio",
  "scrollbar", "searchbox", "slider", "spinbutton", "switch", "tab", "textbox", "treeitem", "gridcell",
]);

export function blockedHost(hostname) {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  // The CI job checks the built site on localhost (ALLOW_LOCAL_TARGETS=1, the same flag the checker takes); loopback only, plus the Docker host alias for the spike's container runs.
  if (process.env.ALLOW_LOCAL_TARGETS === "1" && (h === "localhost" || h === "127.0.0.1" || h === "::1" || h === "host.docker.internal")) return false;
  if (h === "localhost" || h.endsWith(".localhost") || h.endsWith(".local") || h.endsWith(".internal")) return true;
  const v = isIP(h);
  if (v === 4) {
    const [a, b] = h.split(".").map(Number);
    return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127);
  }
  if (v === 6) return h === "::1" || h === "::" || h.startsWith("fe80") || h.startsWith("fc") || h.startsWith("fd") || h.startsWith("::ffff:");
  return false;
}

/**
 * Parses Playwright's aria snapshot (YAML, one node per line: `- role "name" [attr]`)
 * into the tree shape the site uses. Text nodes are dropped, like the site's tree.
 */
export function parseAriaSnapshot(yaml) {
  const nodes = [];
  let truncated = 0;
  let interactiveCount = 0;
  let unnamedCount = 0;
  for (const raw of yaml.split("\n")) {
    const m = /^(\s*)- ([a-z]+)(?: "((?:[^"\\]|\\.)*)")?(.*)$/.exec(raw);
    if (!m) continue;
    const [, indent, role, name = "", rest] = m;
    if (role === "text") continue;
    const level = rest.match(/\[level=(\d)\]/)?.[1];
    const interactive = INTERACTIVE_ROLES.has(role);
    if (interactive) {
      interactiveCount += 1;
      if (!name) unnamedCount += 1;
    }
    if (nodes.length >= MAX_TREE_NODES) {
      truncated += 1;
      continue;
    }
    nodes.push({ role: role === "heading" && level ? `heading level ${level}` : role, name: name.replace(/\\"/g, '"'), selector: "", depth: Math.floor(indent.length / 2), interactive, landmark: null });
  }
  return { kind: "computed", nodes, truncated, interactiveCount, unnamedCount };
}

/** The default launcher: Playwright's own Chromium on this machine. */
async function launchLocal({ webmcp }) {
  const { chromium } = require("playwright");
  return chromium.launch({ args: webmcp ? ["--enable-features=WebMCPTesting"] : [] });
}

/**
 * Opens the page and gathers everything the rendered checks need. `webmcp:
 * true` starts Chromium with the WebMCP testing flag. `launch` swaps the
 * browser (the hosted spike passes a slim Chromium; spike/rendered/);
 * `totalTimeoutMs` is the hard cap, after which the run is abandoned with an
 * error, the browser closed and nothing kept. `exitOnTimeout` is the command
 * line behaviour (exit code 1); a server passes false and gets a rejection.
 */
export async function renderPage(url, { webmcp = true, people = true, waitFor = null, log = () => {}, launch = launchLocal, totalTimeoutMs = TOTAL_TIMEOUT_MS, exitOnTimeout = true } = {}) {
  const axePath = require.resolve("axe-core/axe.min.js");
  const browser = await launch({ webmcp });
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, acceptDownloads: false });
  // Every request the page makes, the page itself included: no private, loopback, link-local or metadata address, no scheme but http(s).
  await context.route("**/*", (route) => {
    const u = new URL(route.request().url());
    if (!["http:", "https:"].includes(u.protocol) || blockedHost(u.hostname)) return route.abort();
    return route.continue();
  });
  const page = await context.newPage();
  // A page that opens an alert or a prompt would hang the run; dismissing it is the whole point, so a dismiss that fails is ignored.
  page.on("dialog", (d) => d.dismiss().catch(() => undefined));
  let timedOut;
  const deadline = setTimeout(() => {
    log(`Rendered checks stopped after ${totalTimeoutMs / 1000} s.`);
    if (exitOnTimeout) process.exit(1);
    timedOut?.(new Error(`Rendered checks stopped after ${totalTimeoutMs / 1000} s.`));
  }, totalTimeoutMs);
  const capped = (promise) => Promise.race([promise, new Promise((_, reject) => (timedOut = reject))]);
  try {
    return await capped(run());
  } finally {
    clearTimeout(deadline);
    await browser.close().catch(() => undefined);
  }

  async function run() {
    await page.goto(url, { waitUntil: "load", timeout: NAV_TIMEOUT_MS });
    // A results page fetches after load; the caller names the element that means "rendered".
    if (waitFor) await page.waitForSelector(waitFor, { timeout: NAV_TIMEOUT_MS });
    await page.waitForTimeout(500);
    const html = await page.content();
    const yaml = await page.locator("body").ariaSnapshot();
    const tree = parseAriaSnapshot(yaml);
    const webmcpResult = await page.evaluate(async () => {
      const ctx = document.modelContext ?? navigator.modelContext ?? null;
      if (!ctx) return { api: "none", tools: [] };
      const where = document.modelContext ? "document.modelContext" : "navigator.modelContext";
      const lister = ["listTools", "getTools", "tools"].find((k) => typeof ctx[k] === "function" || Array.isArray(ctx[k]));
      let tools = [];
      try {
        const raw = lister ? (typeof ctx[lister] === "function" ? await ctx[lister]() : ctx[lister]) : [];
        tools = Array.isArray(raw) ? raw.map((t) => ({ name: String(t.name ?? ""), description: String(t.description ?? "").slice(0, 120) })) : [];
      } catch {
        tools = [];
      }
      return { api: where, tools, enumerable: Boolean(lister) };
    });
    let peopleResults = [];
    if (people) {
      await page.addScriptTag({ path: axePath });
      const axe = await page.evaluate(
        async (tags) => await window.axe.run(document, { runOnly: { type: "tag", values: tags }, rules: { "target-size": { enabled: true } }, resultTypes: ["violations", "incomplete"] }),
        AXE_TAGS,
      );
      for (const v of axe.violations) peopleResults.push(axeResult(v, "fail"));
      for (const v of axe.incomplete) peopleResults.push(axeResult(v, "needs_review"));
      peopleResults.push(await focusVisible(page));
      peopleResults.push(await focusObscured(page));
      peopleResults.push(await reflow(page));
    }
    return { url, html, tree, webmcp: webmcpResult, people: peopleResults };
  }
}

function criterionOf(tags) {
  for (const t of tags) {
    const m = /^wcag(\d)(\d)(\d+)$/.exec(t);
    if (m) return `${m[1]}.${m[2]}.${m[3]}`;
  }
  return null;
}

function axeResult(v, status) {
  const c = criterionOf(v.tags);
  return {
    id: `axe:${v.id}`,
    title: v.help,
    what: v.description,
    status: v.tags.includes("best-practice") && !c ? "advice" : status,
    count: v.nodes.length,
    items: v.nodes.slice(0, 25).map((n) => ({ selector: n.target.join(" "), snippet: n.html.slice(0, 160), note: n.failureSummary?.split("\n").slice(1, 3).join("; ") })),
    fix: v.helpUrl,
    criteria: c ? [c] : [],
    source: { label: "axe-core", url: v.helpUrl, checked: new Date().toISOString().slice(0, 10) },
    tag: "STANDARD",
    runs: "rendered",
    basis: "computed",
  };
}

const own = (id, title, criteria, slug, status, items, fix) => ({
  id,
  title,
  status: items.length ? status : "pass",
  count: items.length,
  items: items.slice(0, 25),
  criteria,
  fix,
  source: { label: `Understanding ${criteria[0]}`, url: `${UNDERSTANDING}${slug}.html`, checked: "2026-11-30" },
  tag: "STANDARD",
  runs: "rendered",
  basis: "computed",
});

// Tabs through the page and compares the focused element's styles with its unfocused ones.
async function focusVisible(page) {
  const items = await page.evaluate((max) => {
    const sel = (el) => el.tagName.toLowerCase() + (el.id ? `#${el.id}` : "") + (el.className && typeof el.className === "string" ? `.${el.className.trim().split(/\s+/)[0]}` : "");
    const snap = (el) => {
      const s = getComputedStyle(el);
      return [s.outlineStyle, s.outlineWidth, s.outlineColor, s.boxShadow, s.borderColor, s.backgroundColor, s.color, s.textDecorationLine].join("|");
    };
    const out = [];
    const seen = new Set();
    document.body.focus();
    for (let i = 0; i < max; i += 1) {
      const before = document.activeElement;
      const candidates = Array.from(document.querySelectorAll("a[href], button, input, select, textarea, summary, [tabindex]")).filter((el) => !el.disabled && el.tabIndex >= 0 && !seen.has(el) && el.getClientRects().length);
      const el = candidates[0];
      if (!el) break;
      seen.add(el);
      const idle = snap(el);
      el.focus({ focusVisible: true });
      if (document.activeElement !== el) continue;
      const focused = snap(el);
      if (focused === idle) out.push({ selector: sel(el), snippet: el.outerHTML.slice(0, 160), note: "no visible change on focus" });
      if (before && before !== document.body) before.blur();
    }
    return out;
  }, MAX_FOCUS_STEPS);
  return own("focus_visible", "Focus is visible", ["2.4.7"], "focus-visible", "needs_review", items, "Keep the browser's focus outline, or style focus-visible with a ring that contrasts at 3 to 1.");
}

// A focused element fully under a fixed or sticky element fails 2.4.11.
async function focusObscured(page) {
  const items = await page.evaluate((max) => {
    const sel = (el) => el.tagName.toLowerCase() + (el.id ? `#${el.id}` : "");
    const out = [];
    const els = Array.from(document.querySelectorAll("a[href], button, input, select, textarea, summary, [tabindex]")).filter((el) => !el.disabled && el.tabIndex >= 0 && el.getClientRects().length).slice(0, max);
    for (const el of els) {
      el.focus();
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      const points = [
        [r.left + 2, r.top + 2],
        [r.right - 2, r.top + 2],
        [r.left + 2, r.bottom - 2],
        [r.right - 2, r.bottom - 2],
        [r.left + r.width / 2, r.top + r.height / 2],
      ];
      let covered = 0;
      let by = null;
      for (const [x, y] of points) {
        const top = document.elementFromPoint(x, y);
        if (!top || el.contains(top) || top.contains(el)) continue;
        let cur = top;
        while (cur && cur !== document.body) {
          const pos = getComputedStyle(cur).position;
          if (pos === "fixed" || pos === "sticky") {
            covered += 1;
            by = cur;
            break;
          }
          cur = cur.parentElement;
        }
      }
      if (covered === points.length && by) out.push({ selector: sel(el), snippet: el.outerHTML.slice(0, 160), note: `fully covered by ${sel(by)}` });
    }
    return out;
  }, MAX_FOCUS_STEPS);
  return own("focus_obscured", "Focused elements are not hidden behind sticky bars", ["2.4.11"], "focus-not-obscured-minimum", "needs_review", items, "Use scroll padding for sticky bars; make banners modal or close them when focus leaves.");
}

// At 320 CSS px wide, the document must not scroll sideways (tables, code and charts may, inside their own scroll container).
async function reflow(page) {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.waitForTimeout(300);
  const items = await page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    const scroll = Math.max(document.documentElement.scrollWidth, document.body.scrollWidth);
    if (scroll <= width + 1) return [];
    let widest = null;
    for (const el of document.body.querySelectorAll("*")) {
      const r = el.getBoundingClientRect();
      if (r.right > width + 1 && (!widest || r.right > widest.r)) {
        const inScroller = el.closest("pre, table, figure, [style*='overflow']");
        if (inScroller && getComputedStyle(inScroller).overflowX !== "visible") continue;
        widest = { el, r: r.right };
      }
    }
    return [{ selector: widest ? widest.el.tagName.toLowerCase() + (widest.el.id ? `#${widest.el.id}` : "") : "html", snippet: widest ? widest.el.outerHTML.slice(0, 160) : "", note: `the page is ${scroll} px wide in a ${width} px viewport` }];
  });
  return own("reflow", "The page reflows at 320 pixels", ["1.4.10"], "reflow", "fail", items, "Let rows wrap; give tables and code their own horizontal scroll container.");
}

/** Lines the way Playwright and Claude print a tree: `- link "Pricing"`, unnamed controls as `- button ""`. */
export function treeLines(tree) {
  return tree.nodes.map((n) => `${"  ".repeat(n.depth)}- ${n.role}${n.name ? ` "${n.name}"` : n.interactive ? ' ""' : ""}`);
}
