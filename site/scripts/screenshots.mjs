// Screenshots of the site in light and dark at phone, desktop and wide widths.
// Needs a running site (npm run dev or npm start) and Playwright's Chromium:
//   npx playwright install chromium
//
// The full run is slow (7 pages x 2 themes x 3 widths, plus the report and a
// site check). Filter it:
//   npm run screenshots -- --pages home,post --widths desktop --themes light
//   npm run screenshots -- --pages check-short,report
// Names: home, check-long, check-short (adds report), check-people, check-agents, site, post, explainer, home-agents, posts, design.
// Widths: phone 375, desktop 1280, laptop 1440, wide 1600 (--widths phone,laptop).
// Widths: phone (375), desktop (1280), wide (1600). Themes: light, dark.
// Output: site/screenshots/*.png (gitignored).
import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const LONG = process.env.LONG_URL ?? "https://en.wikipedia.org/wiki/Search_engine_optimization";
const SHORT = process.env.SHORT_URL ?? "https://example.com/";
const SITE = process.env.SITE_DOMAIN ?? "example.com";
const out = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "screenshots");
mkdirSync(out, { recursive: true });

const ALL_PAGES = [
  { name: "home", path: "/", wait: "h1" },
  { name: "check-long", path: `/check?url=${encodeURIComponent(LONG)}&q=${encodeURIComponent("What is search engine optimization?")}`, wait: "[data-results], h1" },
  { name: "check-short", path: `/check?url=${encodeURIComponent(SHORT)}`, wait: "[data-results], h1", report: true },
  { name: "check-people", path: `/check?url=${encodeURIComponent(SHORT)}#people`, wait: "[data-people], h1" },
  { name: "check-agents", path: `/check?url=${encodeURIComponent(SHORT)}#agents`, wait: "[data-agents], h1" },
  { name: "site", path: `/site?domain=${encodeURIComponent(SITE)}`, wait: '[data-site-results="final"]', timeout: 180_000 },
  { name: "post", path: "/posts/length", wait: "h1" },
  { name: "explainer", path: "/posts/how-agents-read-your-site", wait: "h1" },
  { name: "home-agents", path: "/#people-and-agents", wait: "#use-heading" },
  { name: "posts", path: "/posts", wait: "h1" },
  { name: "design", path: "/design", wait: "h1" },
];
const ALL_WIDTHS = [
  { name: "phone", width: 375, height: 812 },
  { name: "desktop", width: 1280, height: 900 },
  { name: "laptop", width: 1440, height: 900 },
  { name: "wide", width: 1600, height: 1000 },
];
const ALL_THEMES = ["light", "dark"];

function arg(name) {
  const i = process.argv.indexOf(`--${name}`);
  return i === -1 ? null : (process.argv[i + 1] ?? "").split(",").filter(Boolean);
}
const pick = (all, wanted, key) => (wanted ? all.filter((x) => wanted.includes(key ? x[key] : x)) : all);
const pages = pick(ALL_PAGES, arg("pages"), "name");
const widths = pick(ALL_WIDTHS, arg("widths"), "name");
const themes = pick(ALL_THEMES, arg("themes"));
console.log(`${pages.length} page(s) x ${widths.length} width(s) x ${themes.length} theme(s)`);

// The site has to be running already; say so instead of dying with a Playwright stack trace.
try {
  await fetch(BASE, { signal: AbortSignal.timeout(5000) });
} catch {
  console.error(`Nothing is listening at ${BASE}. Start the site in another terminal first (npm run dev, or npm run build && npm start), then run this again.`);
  process.exit(1);
}

const browser = await chromium.launch();
try {
  for (const theme of themes) {
    for (const size of widths) {
      const context = await browser.newContext({ viewport: { width: size.width, height: size.height }, colorScheme: theme, deviceScaleFactor: 1 });
      const page = await context.newPage();
      page.setDefaultTimeout(30_000);
      page.setDefaultNavigationTimeout(60_000);
      for (const target of pages) {
        await page.goto(`${BASE}${target.path}`, { waitUntil: "networkidle" });
        // Results pages fetch after load; wait for the results container or an error heading.
        await page.waitForSelector(target.wait, { timeout: target.timeout ?? 30_000 }).catch(() => undefined);
        await page.waitForTimeout(600);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
        const file = path.join(out, `${target.name}-${theme}-${size.name}.png`);
        await page.screenshot({ path: file, fullPage: true });
        console.log(`${file}${overflow ? "   (horizontal overflow!)" : ""}`);
        if (target.report) {
          // The PDF report page gets its data from the results page's "Download PDF"
          // button. Click it from inside the page (no actionability wait, so an overlay
          // cannot block it), then wait for the report route with a hard timeout.
          try {
            const clicked = await page.evaluate(() => {
              const button = document.querySelector("[data-export-pdf]");
              if (!(button instanceof HTMLElement)) return false;
              button.click();
              return true;
            });
            if (clicked) {
              await page.waitForURL("**/check/report**", { timeout: 15_000 });
              await page.waitForSelector("[data-report]", { timeout: 15_000 });
              await page.waitForTimeout(400);
              const reportFile = path.join(out, `report-${theme}-${size.name}.png`);
              await page.screenshot({ path: reportFile, fullPage: true });
              console.log(reportFile);
            } else {
              console.log(`report-${theme}-${size.name}: no Download PDF button (results did not load)`);
            }
          } catch (err) {
            console.log(`report-${theme}-${size.name}: skipped (${err instanceof Error ? err.message.split("\n")[0] : err})`);
          }
        }
      }
      await context.close();
    }
  }
} finally {
  await browser.close();
}
