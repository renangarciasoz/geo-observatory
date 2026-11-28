// Takes screenshots of the home page and two results pages in light and dark
// mode at phone and desktop widths. Needs a running site (npm run dev or
// npm start) and Playwright's Chromium:
//   npx playwright install chromium
//   BASE_URL=http://localhost:3000 node scripts/screenshots.mjs
// Output: site/screenshots/*.png (gitignored).
import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const LONG = process.env.LONG_URL ?? "https://en.wikipedia.org/wiki/Search_engine_optimization";
const SHORT = process.env.SHORT_URL ?? "https://example.com/";
const out = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "screenshots");
mkdirSync(out, { recursive: true });

const SITE = process.env.SITE_DOMAIN ?? "example.com";
const pages = [
  { name: "home", path: "/", wait: "h1" },
  { name: "check-long", path: `/check?url=${encodeURIComponent(LONG)}&q=${encodeURIComponent("What is search engine optimization?")}`, wait: "[data-results], h1" },
  { name: "check-short", path: `/check?url=${encodeURIComponent(SHORT)}`, wait: "[data-results], h1", report: true },
  { name: "site", path: `/site?domain=${encodeURIComponent(SITE)}`, wait: "[data-site-results]", timeout: 80_000 },
  { name: "post", path: "/length", wait: "h1" },
  { name: "design", path: "/design", wait: "h1" },
];
const widths = [
  { name: "phone", width: 375, height: 812 },
  { name: "desktop", width: 1280, height: 900 },
  { name: "wide", width: 1600, height: 1000 },
];
const themes = ["light", "dark"];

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
