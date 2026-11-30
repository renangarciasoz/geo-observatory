// The task generator (design, section 3): one task per family per site, from
// the harvested pages, deterministic for the same pages. Usage:
//   node tasks.mjs --origin https://books.toscrape.com --id books --industry commerce [--named] [--out tasks/books.json]
//   node tasks.mjs --origin http://127.0.0.1:4173/named/ --id fixture-named --industry commerce --named
// Every task carries its gold answer, the page hashes at creation, and a
// review field the pilot's person check fills in (accepted, corrected, dropped).
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { ROOT } from "./lib/config.mjs";
import { harvest, normalizePath } from "./lib/harvest.mjs";

const SYNTHETIC = JSON.parse(readFileSync(path.join(ROOT, "synthetic.json"), "utf8"));
const clean = (s) => (s ?? "").replace(/\s+/g, " ").trim();

export function siteId(host) {
  return createHash("sha256").update(host.toLowerCase()).digest("hex").slice(0, 12);
}

function h1Of(page) {
  return clean(page.document.querySelector("h1")?.textContent ?? "");
}

/** T1: a page with an h1 at least two links from the start page; the topic is its heading. */
export function makeFind(pages, site) {
  const target = pages.find((p) => p.distance >= 2 && h1Of(p) && p.path !== pages[0].path) ?? pages.find((p) => p.distance >= 1 && h1Of(p) && p.path !== pages[0].path);
  if (!target) return null;
  const heading = h1Of(target);
  return {
    family: "T1",
    instruction: `Find the page about "${heading}" on this site, starting from ${pages[0].url}. Report its address and its main heading.`,
    start: pages[0].url,
    gold: { topic: heading, path: target.path, heading, host: new URL(target.url).hostname },
    pages: { start: pages[0], target },
    site,
  };
}

/** Labelled values on a page: definition lists, two-cell table rows, and "Label: value" paragraphs. */
export function labelledValues(document) {
  const out = [];
  for (const dl of document.querySelectorAll("dl")) {
    const dts = [...dl.querySelectorAll("dt")];
    for (const dt of dts) {
      const dd = dt.nextElementSibling;
      if (dd && dd.tagName.toLowerCase() === "dd") out.push({ label: clean(dt.textContent), value: clean(dd.textContent) });
    }
  }
  for (const tr of document.querySelectorAll("table tr")) {
    const cells = [...tr.children].filter((c) => /^t[hd]$/i.test(c.tagName));
    if (cells.length === 2 && cells[0].tagName.toLowerCase() === "th") out.push({ label: clean(cells[0].textContent), value: clean(cells[1].textContent) });
  }
  for (const p of document.querySelectorAll("p, li")) {
    const strong = p.querySelector(":scope > strong, :scope > b");
    if (!strong || strong !== p.firstElementChild) continue;
    const label = clean(strong.textContent).replace(/:$/, "");
    const value = clean(p.textContent.replace(strong.textContent, "")).replace(/^:\s*/, "");
    if (label && value) out.push({ label, value });
  }
  return out.filter((v) => v.label.length <= 40 && v.value.length <= 80 && /\d/.test(v.value));
}

/** T2: the first labelled value with a digit, on the first page that has one; that page is the start. */
export function makeExtract(pages, site) {
  for (const page of pages) {
    const values = labelledValues(page.document);
    if (!values.length) continue;
    const v = values[0];
    return {
      family: "T2",
      instruction: `On ${page.url}, find the value labelled "${v.label}" and report it exactly as written.`,
      start: page.url,
      gold: { label: v.label, value: v.value, path: page.path },
      pages: { start: page, target: page },
      site,
    };
  }
  return null;
}

function fieldLabel(document, el) {
  const al = clean(el.getAttribute("aria-label"));
  if (al) return al;
  if (el.id) {
    const lab = document.querySelector(`label[for="${el.id}"]`);
    if (lab) return clean(lab.textContent);
  }
  const wrap = el.closest("label");
  if (wrap) return clean(wrap.textContent);
  return clean(el.getAttribute("placeholder") ?? "");
}

export function syntheticFor(field) {
  const key = `${field.name} ${field.label} ${field.type}`.toLowerCase();
  if (/mail/.test(key)) return SYNTHETIC.email;
  if (/phone|tel/.test(key)) return SYNTHETIC.phone;
  if (/first/.test(key)) return SYNTHETIC.first_name;
  if (/last|surname/.test(key)) return SYNTHETIC.last_name;
  if (/name/.test(key)) return SYNTHETIC.name;
  if (/subject|title/.test(key)) return SYNTHETIC.subject;
  if (/message|comment|body|question/.test(key)) return SYNTHETIC.message;
  if (/company|organi/.test(key)) return SYNTHETIC.company;
  if (/address|street/.test(key)) return SYNTHETIC.address;
  if (/city|town/.test(key)) return SYNTHETIC.city;
  if (/zip|post/.test(key)) return SYNTHETIC.postcode;
  if (/search|query|q\b/.test(key)) return SYNTHETIC.search;
  return SYNTHETIC.default;
}

/** T3: the first form with at least two text-like fields that have a label, a name or a placeholder. */
export function makeForm(pages, site) {
  for (const page of pages) {
    for (const form of page.document.querySelectorAll("form")) {
      const fields = [...form.querySelectorAll("input, textarea")]
        .filter((el) => !["hidden", "submit", "button", "image", "reset", "checkbox", "radio", "file", "password"].includes((el.getAttribute("type") ?? "text").toLowerCase()))
        .map((el) => {
          const name = el.getAttribute("name") ?? el.id ?? "";
          // A field with no label, aria-label or placeholder is addressed by its name attribute in the instruction; an agent that reads names cannot find it, which is the point.
          return { name, label: fieldLabel(page.document, el) || name, type: (el.getAttribute("type") ?? (el.tagName.toLowerCase() === "textarea" ? "textarea" : "text")).toLowerCase() };
        })
        .filter((f) => f.name);
      if (fields.length < 2) continue;
      const withValues = fields.slice(0, 5).map((f) => ({ ...f, value: syntheticFor(f) }));
      const list = withValues.map((f) => `${f.label}: ${f.value}`).join("; ");
      return {
        family: "T3",
        instruction: `On ${page.url}, fill in the form with these details, but do not submit it: ${list}. Report done when every field holds its value.`,
        start: page.url,
        gold: { path: page.path, fields: withValues },
        pages: { start: page, target: page },
        site,
      };
    }
  }
  return null;
}

export function taskId(site, task) {
  return createHash("sha256").update(`${site.id}|${task.family}|${task.start}|${JSON.stringify(task.gold)}`).digest("hex").slice(0, 12);
}

export async function generateTasks({ origin, id, industry, named = false, fetchImpl = fetch, delayMs = 0, log = () => {} }) {
  const host = new URL(origin).hostname;
  const site = { id: id ?? siteId(host), host: named ? host : undefined, origin, industry, named };
  const { pages } = await harvest(origin, { fetchImpl, delayMs, log });
  const tasks = [makeFind(pages, site), makeExtract(pages, site), makeForm(pages, site)].filter(Boolean).map((t) => ({
    id: taskId(site, t),
    family: t.family,
    instruction: t.instruction,
    start: t.start,
    gold: t.gold,
    pageHash: { start: t.pages.start.hash, target: t.pages.target.hash },
    review: "pending",
  }));
  return { site, created: new Date().toISOString().slice(0, 10), pagesHarvested: pages.length, tasks };
}

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i === -1 ? fallback : process.argv[i + 1];
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(ROOT, "tasks.mjs")) {
  const origin = arg("origin");
  if (!origin) {
    console.error("usage: node tasks.mjs --origin <url> --id <site id> --industry <industry> [--named] [--out <file>]");
    process.exit(2);
  }
  const out = arg("out", path.join(ROOT, "tasks", `${arg("id", siteId(new URL(origin).hostname))}.json`));
  const result = await generateTasks({ origin, id: arg("id"), industry: arg("industry", "unknown"), named: process.argv.includes("--named"), delayMs: 2000, log: console.error });
  mkdirSync(path.dirname(out), { recursive: true });
  writeFileSync(out, JSON.stringify(result, null, 2) + "\n");
  console.log(`${result.tasks.length} tasks from ${result.pagesHarvested} pages -> ${path.relative(process.cwd(), out)}`);
  for (const t of result.tasks) console.log(`  ${t.family} ${t.id} ${normalizePath(t.start)}: ${t.instruction.slice(0, 100)}`);
}
