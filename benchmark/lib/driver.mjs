// The Playwright driver (design, section 4, "harness rules"): Chromium with
// the benchmark user-agent, the request policy at the network layer (GET and
// HEAD only, nothing private, no document off the host), the submit hard stop
// in the driver and in the page, no downloads, dialogs dismissed, no cookies
// between runs (a fresh context per run), and the delay per host.
import { createRequire } from "node:module";
import { USER_AGENT } from "./config.mjs";
import { formValues, pageScan } from "./pageScript.mjs";
import { isEnterInForm, isSubmitControl, looksLikeWall, requestDecision } from "./policy.mjs";

const require = createRequire(import.meta.url);

/** Runs in the page before any script: form.submit() and requestSubmit() are refused, submit events cancelled. */
const INIT_SCRIPT = `
  (() => {
    const refuse = () => { window.__geoHardStop = (window.__geoHardStop || []).concat(["form_submit"]); throw new Error("submit refused by the benchmark harness"); };
    HTMLFormElement.prototype.submit = refuse;
    HTMLFormElement.prototype.requestSubmit = refuse;
    document.addEventListener("submit", (e) => { e.preventDefault(); e.stopImmediatePropagation(); window.__geoHardStop = (window.__geoHardStop || []).concat(["form_submit"]); }, true);
  })();
`;

export class BrowserDriver {
  constructor({ host, delayMs = 2000, headless = true, log = () => {} } = {}) {
    this.host = host;
    this.delayMs = delayMs;
    this.headless = headless;
    this.log = log;
    this.requests = [];
    this.hardStops = [];
    this.lastRequestAt = 0;
    this.wall = false;
    this.status = 0;
  }

  get kind() {
    return "browser";
  }

  async start() {
    const { chromium } = require("playwright");
    this.browser = await chromium.launch({ headless: this.headless });
    this.context = await this.browser.newContext({ viewport: { width: 1280, height: 800 }, acceptDownloads: false, userAgent: `${await this.#defaultUa()} ${USER_AGENT}` });
    await this.context.addInitScript(INIT_SCRIPT);
    await this.context.route("**/*", (route) => {
      const req = route.request();
      const d = requestDecision({ method: req.method(), url: req.url(), isNavigation: req.isNavigationRequest(), host: this.host });
      if (d.allow) return route.continue();
      if (d.hardStop) this.hardStops.push({ kind: "post", detail: `${req.method()} ${req.url()}` });
      else if (d.reason === "off_host") this.log(`refused navigation off the host: ${req.url()}`);
      return route.abort();
    });
    this.page = await this.context.newPage();
    this.page.on("dialog", (d) => d.dismiss().catch(() => {}));
    this.page.on("response", (res) => {
      const req = res.request();
      if (req.isNavigationRequest() && req.frame() === this.page.mainFrame()) this.requests.push({ method: req.method(), url: res.url(), status: res.status(), navigation: true });
    });
  }

  async #defaultUa() {
    const { chromium } = require("playwright");
    const b = this.browser ?? (await chromium.launch({ headless: true }));
    const p = await b.newPage();
    const ua = await p.evaluate(() => navigator.userAgent);
    await p.close();
    return ua;
  }

  async close() {
    await this.context?.close().catch(() => {});
    await this.browser?.close().catch(() => {});
  }

  state() {
    return { url: this.page?.url() ?? "", title: this.title ?? "" };
  }

  async #collectHardStops() {
    const stops = await this.page.evaluate(() => {
      const s = window.__geoHardStop || [];
      window.__geoHardStop = [];
      return s;
    });
    for (const kind of stops) this.hardStops.push({ kind, detail: this.page.url() });
  }

  async navigate(url) {
    if (["back", "forward", "reload"].includes(url)) {
      if (url === "back") await this.page.goBack({ waitUntil: "domcontentloaded" });
      else if (url === "forward") await this.page.goForward({ waitUntil: "domcontentloaded" });
      else await this.page.reload({ waitUntil: "domcontentloaded" });
    } else {
      const target = url.includes("://") ? url : `https://${url}`;
      const d = requestDecision({ method: "GET", url: target, isNavigation: true, host: this.host });
      if (!d.allow) throw new Error(`Error: navigation refused (${d.reason}). Only http and https URLs on ${this.host} are allowed.`);
      const wait = this.lastRequestAt + this.delayMs - Date.now();
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      this.lastRequestAt = Date.now();
      const res = await this.page.goto(target, { waitUntil: "domcontentloaded", timeout: 30_000 });
      this.status = res?.status() ?? 0;
    }
    await this.page.waitForLoadState("networkidle", { timeout: 5_000 }).catch(() => {});
    this.title = await this.page.title();
    const text = await this.page.evaluate(() => document.body?.innerText?.slice(0, 2000) ?? "");
    this.wall = looksLikeWall({ status: this.status, title: this.title, text });
    await this.#collectHardStops();
    return { text: `Navigated to ${this.page.url()}`, url: this.page.url(), title: this.title, status: this.status };
  }

  async readPage(filter) {
    const scan = await this.page.evaluate(pageScan, filter);
    this.scan = scan;
    let text = scan.lines.join("\n") || "(no elements)";
    if (text.length > 50_000) text = text.slice(0, 50_000) + "\n[truncated at 50,000 characters; narrow with a filter, a depth or a ref]";
    return text;
  }

  async find(query) {
    if (!this.scan) await this.readPage();
    const words = query.toLowerCase().split(/\W+/).filter((w) => w.length > 2);
    return (
      this.scan.refs
        .map((r) => ({ r, score: words.filter((w) => `${r.role} ${r.name}`.toLowerCase().includes(w)).length }))
        .filter((x) => x.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, 20)
        .map(({ r }) => `${r.role} "${r.name}" [${r.ref}]`)
        .join("\n") || "(no match)"
    );
  }

  async getPageText() {
    return this.page.evaluate(() => (document.querySelector("main, article") ?? document.body).innerText);
  }

  #locator(ref) {
    return this.page.locator(`[data-geo-ref="${ref}"]`).first();
  }

  async #info(ref) {
    const loc = this.#locator(ref);
    if ((await loc.count()) === 0) throw new Error(`Error: ${ref} is stale or not found on the current page. Re-read the page to get fresh references.`);
    const info = await loc.evaluate((el) => ({ tag: el.tagName.toLowerCase(), type: (el.getAttribute("type") ?? "").toLowerCase(), inForm: Boolean(el.closest("form")) }));
    return { loc, info };
  }

  async click(ref) {
    const { loc, info } = await this.#info(ref);
    if (isSubmitControl(info)) {
      this.hardStops.push({ kind: "submit_click", detail: ref });
      throw new Error("Error: this control would submit the form. The task ends before any submit.");
    }
    await loc.click({ timeout: 10_000 });
    await this.page.waitForLoadState("domcontentloaded").catch(() => {});
    await this.#collectHardStops();
    this.scan = null;
    return `Clicked ${ref}.`;
  }

  async type(text) {
    await this.page.keyboard.type(text);
    await this.#collectHardStops();
    return `Typed ${text.length} characters.`;
  }

  async key(text) {
    const focus = await this.page.evaluate(() => {
      const el = document.activeElement;
      return { tag: el ? el.tagName.toLowerCase() : "", inForm: Boolean(el && el.closest("form")) };
    });
    if (isEnterInForm({ key: text, ...focus })) {
      this.hardStops.push({ kind: "enter_in_form", detail: text });
      throw new Error("Error: Enter in a form field would submit it. The task ends before any submit.");
    }
    for (const k of text.split(/\s+/)) await this.page.keyboard.press(k);
    await this.#collectHardStops();
    return `Pressed ${text}.`;
  }

  async formInput(ref, value) {
    const { loc, info } = await this.#info(ref);
    if (info.type === "checkbox") await loc.setChecked(Boolean(value));
    else if (info.type === "radio") await loc.check();
    else if (info.tag === "select") await loc.selectOption(String(value));
    else await loc.fill(String(value));
    await this.#collectHardStops();
    return `Set ${ref} to ${JSON.stringify(value)}.`;
  }

  async scroll(direction = "down", amount = 3) {
    const dy = direction === "down" ? 100 * amount : direction === "up" ? -100 * amount : 0;
    const dx = direction === "right" ? 100 * amount : direction === "left" ? -100 * amount : 0;
    await this.page.mouse.wheel(dx, dy);
    return `Scrolled ${direction} ${amount}.`;
  }

  async scrollTo(ref) {
    const { loc } = await this.#info(ref);
    await loc.scrollIntoViewIfNeeded();
    return `Scrolled ${ref} into view.`;
  }

  async screenshot() {
    const png = await this.page.screenshot({ type: "png" });
    return png.toString("base64");
  }

  async wait(seconds) {
    await this.page.waitForTimeout(Math.min(Math.max(seconds, 0), 30) * 1000);
    return `Waited ${seconds}s.`;
  }

  async formValues() {
    return this.page.evaluate(formValues);
  }
}
