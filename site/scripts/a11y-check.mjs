// Accessibility check of one page, for people (docs/accessibility.md, ADR 0025).
//   npm run a11y -- https://example.com/page            static rules, through the checker's API
//   npm run a11y -- https://example.com/page --render   plus the rules that need a browser:
//                                                        axe-core (WCAG 2.0, 2.1, 2.2 A and AA, target size on),
//                                                        focus visible, focus not obscured, reflow at 320 px
// The static rules come from the running checker (BASE_URL, default the
// production site), so the result is the same one the results page shows.
// The browser runs here, on your machine, with Playwright's Chromium: the
// page never goes through a server. Every request the page makes, the page
// itself included, is refused when its host is a private, loopback,
// link-local or metadata address, the same ranges as the server fetch. The
// check is on the host name as written, not on what DNS resolves it to,
// which is enough for a tool that runs on your own machine against a URL
// you typed; the server-side checker does the resolved-address check.
// Exit code 1 when any rule fails (needs review and advice do not fail).
import { createRequire } from "node:module";
import { isIP } from "node:net";

const args = process.argv.slice(2);
const url = args.find((a) => a.startsWith("http"));
const render = args.includes("--render");
const json = args.includes("--json");
const base = (process.env.BASE_URL ?? "https://www.geo-observatory.com").replace(/\/$/, "");
if (!url) {
  console.error("Usage: npm run a11y -- <url> [--render] [--json] [BASE_URL=http://localhost:3000]");
  process.exit(2);
}

const STATUS = { fail: "FAIL", needs_review: "REVIEW", advice: "advice", pass: "ok", not_checked: "skip" };
const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const UNDERSTANDING = "https://www.w3.org/WAI/WCAG22/Understanding/";
const NAV_TIMEOUT_MS = 15_000;
const TOTAL_TIMEOUT_MS = 30_000;
const MAX_FOCUS_STEPS = 60;

// 1. Static rules, from the checker.
const res = await fetch(`${base}/api/check?url=${encodeURIComponent(url)}`, { headers: { "user-agent": "geo-observatory-a11y-check" } });
const body = await res.json();
if (!body.ok) {
  console.error(`The checker could not fetch the page: ${body.error.code} ${body.error.message}`);
  process.exit(1);
}
const report = body.a11y;
if (!report) {
  console.error("The checker at that address does not return accessibility results yet.");
  process.exit(1);
}
const results = report.people.filter((r) => r.status !== "not_checked");

// 2. Rendered rules, in Playwright's Chromium.
const rendered = [];
if (render) {
  const require = createRequire(import.meta.url);
  const { chromium } = require("playwright");
  const axePath = require.resolve("axe-core/axe.min.js");
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, acceptDownloads: false });
  // Same rule as lib/ip.ts: no private, loopback, link-local or metadata addresses, for the page and every subresource.
  await context.route("**/*", (route) => {
    const u = new URL(route.request().url());
    if (!["http:", "https:"].includes(u.protocol) || blockedHost(u.hostname)) return route.abort();
    return route.continue();
  });
  const page = await context.newPage();
  // A page that opens an alert or a prompt would hang the run; dismissing it is the whole point, so a dismiss that fails is ignored.
  page.on("dialog", (d) => d.dismiss().catch(() => undefined));
  const deadline = setTimeout(() => {
    console.error(`Rendered checks stopped after ${TOTAL_TIMEOUT_MS / 1000} s.`);
    process.exit(1);
  }, TOTAL_TIMEOUT_MS);
  try {
    await page.goto(url, { waitUntil: "load", timeout: NAV_TIMEOUT_MS });
    await page.addScriptTag({ path: axePath });
    const axe = await page.evaluate(
      async (tags) => await window.axe.run(document, { runOnly: { type: "tag", values: tags }, rules: { "target-size": { enabled: true } }, resultTypes: ["violations", "incomplete"] }),
      AXE_TAGS,
    );
    for (const v of axe.violations) rendered.push(axeResult(v, "fail"));
    for (const v of axe.incomplete) rendered.push(axeResult(v, "needs_review"));
    rendered.push(await focusVisible(page));
    rendered.push(await focusObscured(page));
    rendered.push(await reflow(page));
  } finally {
    clearTimeout(deadline);
    await browser.close();
  }
}

// 3. Print.
const all = [...results, ...rendered];
if (json) {
  console.log(JSON.stringify({ url, static: results, rendered, tree: report.tree, checkedAt: report.checkedAt }, null, 2));
} else {
  console.log(`${url}\n`);
  for (const r of all.filter((x) => x.status !== "pass")) {
    console.log(`${STATUS[r.status].padEnd(7)} ${r.title}${r.criteria?.length ? `  [${r.criteria.join(", ")}]` : ""}${r.count ? `  ${r.count} element${r.count === 1 ? "" : "s"}` : ""}`);
    for (const it of (r.items ?? []).slice(0, 8)) console.log(`        ${it.selector}  ${it.snippet}${it.note ? `  (${it.note})` : ""}`);
    if (r.fix) console.log(`        fix: ${r.fix}`);
    if (r.source) console.log(`        source: ${r.source.url}`);
  }
  console.log(`\nok      ${all.filter((x) => x.status === "pass").map((x) => x.title).join(", ") || "none"}`);
  if (!render) console.log(`\nskipped ${report.people.filter((x) => x.status === "not_checked").map((x) => x.title).join(", ")}\n        run again with --render to include them`);
  console.log(`\ntree    ${report.tree.interactiveCount} controls, ${report.tree.unnamedCount} without a name (approximate, from the HTML)`);
  console.log(`\n${report.caveat.text}`);
  for (const s of report.caveat.sources) console.log(`  ${s.label} (${s.url})`);
}
process.exit(all.some((r) => r.status === "fail") ? 1 : 0);

function blockedHost(hostname) {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (h === "localhost" || h.endsWith(".localhost") || h.endsWith(".local") || h.endsWith(".internal")) return true;
  const v = isIP(h);
  if (v === 4) {
    const [a, b] = h.split(".").map(Number);
    return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127);
  }
  if (v === 6) return h === "::1" || h === "::" || h.startsWith("fe80") || h.startsWith("fc") || h.startsWith("fd") || h.startsWith("::ffff:");
  return false;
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
