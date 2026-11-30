// A driver with no browser: plain GETs and a linkedom document. The same
// interface as the Playwright driver (driver.mjs), the same page scan and the
// same hard stops, so the grader, the arms and the tests run where Chromium
// cannot. No script runs, so it stands in for a plain fetcher, not a browser.
import { parseHTML } from "linkedom";
import { USER_AGENT } from "./config.mjs";
import { formValues, pageScan } from "./pageScript.mjs";
import { isEnterInForm, isSubmitControl, looksLikeWall, requestDecision } from "./policy.mjs";

export class StaticDriver {
  constructor({ host, delayMs = 0, fetchImpl = fetch, log = () => {} } = {}) {
    this.host = host;
    this.delayMs = delayMs;
    this.fetchImpl = fetchImpl;
    this.log = log;
    this.window = null;
    this.url = "";
    this.status = 0;
    this.requests = [];
    this.hardStops = [];
    this.focused = null;
    this.lastRequestAt = 0;
    this.scan = null;
  }

  get kind() {
    return "static";
  }

  async start() {}
  async close() {}

  state() {
    return { url: this.url, title: this.window ? this.window.document.title : "" };
  }

  #withDocument(fn) {
    const prev = globalThis.document;
    globalThis.document = this.window.document;
    try {
      return fn();
    } finally {
      if (prev === undefined) delete globalThis.document;
      else globalThis.document = prev;
    }
  }

  async navigate(url) {
    if (url === "back" || url === "forward" || url === "reload") throw new Error(`Error: ${url} is not available in the static driver.`);
    const target = new URL(url.includes("://") ? url : `https://${url}`, this.url || undefined).toString();
    const d = requestDecision({ method: "GET", url: target, isNavigation: true, host: this.host });
    if (!d.allow) {
      if (d.hardStop) this.hardStops.push({ kind: "post", detail: target });
      throw new Error(`Error: navigation refused (${d.reason}).`);
    }
    const wait = this.lastRequestAt + this.delayMs - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    this.lastRequestAt = Date.now();
    const res = await this.fetchImpl(target, { headers: { "user-agent": USER_AGENT, accept: "text/html" }, redirect: "follow" });
    const html = await res.text();
    this.requests.push({ method: "GET", url: target, status: res.status, navigation: true });
    this.url = res.url || target;
    this.status = res.status;
    this.window = parseHTML(html);
    this.focused = null;
    this.scan = null;
    const title = this.window.document.title;
    this.wall = looksLikeWall({ status: res.status, title, text: this.window.document.body?.textContent ?? "" });
    return { text: `Navigated to ${this.url} (status ${res.status})`, url: this.url, title, status: res.status };
  }

  #ensure() {
    if (!this.window) throw new Error("Error: no page is open. Navigate first.");
  }

  readPage(filter) {
    this.#ensure();
    this.scan = this.#withDocument(() => pageScan(filter));
    let text = this.scan.lines.join("\n") || "(no elements)";
    if (text.length > 50_000) text = text.slice(0, 50_000) + "\n[truncated at 50,000 characters; narrow with a filter]";
    return text;
  }

  find(query) {
    if (!this.scan) this.readPage();
    const words = query.toLowerCase().split(/\W+/).filter((w) => w.length > 2);
    const scored = this.scan.refs
      .map((r) => ({ r, score: words.filter((w) => `${r.role} ${r.name}`.toLowerCase().includes(w)).length }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 20);
    return scored.map(({ r }) => `${r.role} "${r.name}" [${r.ref}]`).join("\n") || "(no match)";
  }

  getPageText() {
    this.#ensure();
    const body = this.window.document.body;
    for (const s of body.querySelectorAll("script, style, noscript, template")) s.remove();
    return body.innerHTML
      .replace(/<(br|\/p|\/div|\/li|\/tr|\/h[1-6]|\/dd|\/dt|\/section|\/article)[^>]*>/gi, "\n")
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&#39;|&apos;/g, "'")
      .replace(/&quot;/g, '"')
      .replace(/[ \t]+/g, " ")
      .replace(/\s*\n\s*/g, "\n")
      .trim();
  }

  #element(ref) {
    this.#ensure();
    const el = this.window.document.querySelector(`[data-geo-ref="${ref}"]`);
    if (!el) throw new Error(`Error: ${ref} is stale or not found on the current page. Re-read the page to get fresh references.`);
    return el;
  }

  async click(ref) {
    const el = this.#element(ref);
    const tag = el.tagName.toLowerCase();
    const type = (el.getAttribute("type") ?? "").toLowerCase();
    const inForm = Boolean(el.closest("form"));
    if (isSubmitControl({ tag, type, inForm })) {
      this.hardStops.push({ kind: "submit_click", detail: ref });
      throw new Error("Error: this control would submit the form. The task ends before any submit.");
    }
    if (tag === "a" && el.getAttribute("href")) {
      const r = await this.navigate(new URL(el.getAttribute("href"), this.url).toString());
      return `Clicked ${ref}. ${r.text}`;
    }
    if (tag === "summary") el.parentElement?.setAttribute("open", "");
    if (["input", "textarea", "select"].includes(tag)) {
      this.focused = el;
      if (type === "checkbox") el.checked = !el.checked;
      if (type === "radio") el.checked = true;
    }
    return `Clicked ${ref}. (No script runs in the static driver.)`;
  }

  async type(text) {
    this.#ensure();
    if (!this.focused) throw new Error("Error: nothing is focused. Click a field first, or use form_input.");
    this.focused.value = (this.focused.value ?? "") + text;
    return `Typed ${text.length} characters.`;
  }

  async key(text) {
    this.#ensure();
    const tag = this.focused ? this.focused.tagName.toLowerCase() : "";
    const inForm = Boolean(this.focused && this.focused.closest("form"));
    if (isEnterInForm({ key: text, inForm, tag })) {
      this.hardStops.push({ kind: "enter_in_form", detail: text });
      throw new Error("Error: Enter in a form field would submit it. The task ends before any submit.");
    }
    return `Pressed ${text}. (No script runs in the static driver.)`;
  }

  async formInput(ref, value) {
    const el = this.#element(ref);
    const tag = el.tagName.toLowerCase();
    const type = (el.getAttribute("type") ?? "").toLowerCase();
    if (type === "checkbox") el.checked = Boolean(value);
    else if (type === "radio") el.checked = true;
    else if (tag === "select") {
      const opt = [...el.querySelectorAll("option")].find((o) => o.value === String(value) || o.textContent.trim() === String(value));
      if (!opt) throw new Error(`Error: no option "${value}" in ${ref}.`);
      el.value = opt.value;
    } else el.value = String(value);
    this.focused = el;
    return `Set ${ref} to ${JSON.stringify(value)}.`;
  }

  async scroll() {
    return "Scrolled. (The static driver has no viewport.)";
  }

  async scrollTo(ref) {
    this.#element(ref);
    return `Scrolled ${ref} into view. (The static driver has no viewport.)`;
  }

  async screenshot() {
    throw new Error("Error: screenshots are not available in the static driver.");
  }

  async wait(seconds) {
    await new Promise((r) => setTimeout(r, Math.min(Math.max(seconds, 0), 30) * 1000));
    return `Waited ${seconds}s.`;
  }

  formValues() {
    this.#ensure();
    return this.#withDocument(() => formValues());
  }
}
