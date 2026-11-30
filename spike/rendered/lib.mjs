// Shared by the two variants (the function and the service): the request
// policy, the rate limit, the time cap and the one call into the site's own
// renderer, which already refuses every subresource on a private address.
// Nothing is kept: the result goes back to the caller and the browser closes.
import { createRequire } from "node:module";
import { isIP } from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
/** The site's renderer: axe-core, focus, obscured, reflow, the computed tree, WebMCP after load, and the SSRF rule on every request. */
export const RENDER_MODULE = path.resolve(here, "..", "..", "site", "scripts", "lib", "render.mjs");

/** Hard cap per check, under the 30 s the command line tool allows: a hosted check must answer fast or not at all. */
export const TIME_CAP_MS = 20_000;
/** Rendered checks per client address per minute (ADR 0025's line). */
export const RATE = { limit: 3, windowMs: 60_000 };
/** At most this many browsers at once per process; the rest get 429. */
export const MAX_CONCURRENT = 2;

const buckets = new Map();
export function rateLimited(key, now = Date.now()) {
  const times = (buckets.get(key) ?? []).filter((t) => now - t < RATE.windowMs);
  if (times.length >= RATE.limit) {
    buckets.set(key, times);
    return { limited: true, retryAfterSeconds: Math.ceil((times[0] + RATE.windowMs - now) / 1000) };
  }
  times.push(now);
  buckets.set(key, times);
  return { limited: false, retryAfterSeconds: 0 };
}

/** The same host rule as the site's fetch (lib/safeFetch.ts) and renderer, applied to the URL as typed before anything starts. */
export function targetAllowed(raw) {
  let u;
  try {
    u = new URL(raw);
  } catch {
    return { ok: false, reason: "invalid_url" };
  }
  if (!["http:", "https:"].includes(u.protocol)) return { ok: false, reason: "unsupported_scheme" };
  const h = u.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  // The measuring flag opens the loopback host and, from inside a container, the Docker host alias; nothing else.
  if (process.env.ALLOW_LOCAL_TARGETS === "1" && (h === "localhost" || h === "127.0.0.1" || h === "::1" || h === "host.docker.internal")) return { ok: true, url: u.toString() };
  if (h === "localhost" || h.endsWith(".localhost") || h.endsWith(".local") || h.endsWith(".internal")) return { ok: false, reason: "blocked_address" };
  const v = isIP(h);
  if (v === 4) {
    const [a, b] = h.split(".").map(Number);
    if (a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127)) return { ok: false, reason: "blocked_address" };
  }
  if (v === 6 && (h === "::1" || h === "::" || h.startsWith("fe80") || h.startsWith("fc") || h.startsWith("fd") || h.startsWith("::ffff:"))) return { ok: false, reason: "blocked_address" };
  if (!["80", "443", ""].includes(u.port)) return { ok: false, reason: "blocked_port" };
  return { ok: true, url: u.toString() };
}

/** Launches the slim Chromium (@sparticuz/chromium) through playwright-core, the way a function would. */
export async function launchSlim() {
  const chromium = (await import("@sparticuz/chromium")).default;
  const { chromium: pw } = await import("playwright-core");
  return pw.launch({ executablePath: await chromium.executablePath(), args: [...chromium.args, "--enable-features=WebMCPTesting"], headless: true });
}

/** Launches Playwright's full Chromium, the way the container does. */
export async function launchFull() {
  const { chromium } = require("playwright");
  return chromium.launch({ args: ["--enable-features=WebMCPTesting"] });
}

/**
 * One rendered check: the policy, the cap, the renderer; returns only what
 * the site's rules need (the rendered DOM is reduced to its length, the
 * tree, the WebMCP result and the People results), never the page text.
 */
export async function renderedCheck(rawUrl, launch) {
  const target = targetAllowed(rawUrl);
  if (!target.ok) return { ok: false, status: 400, error: target.reason };
  const { renderPage } = await import(RENDER_MODULE);
  const started = Date.now();
  const r = await renderPage(target.url, { launch, totalTimeoutMs: TIME_CAP_MS, exitOnTimeout: false, log: () => {} });
  return {
    ok: true,
    status: 200,
    url: r.url,
    elapsedMs: Date.now() - started,
    htmlBytes: Buffer.byteLength(r.html, "utf8"),
    tree: { kind: r.tree.kind, interactiveCount: r.tree.interactiveCount, unnamedCount: r.tree.unnamedCount, nodes: r.tree.nodes.length },
    webmcp: r.webmcp,
    people: r.people.map((p) => ({ id: p.id, status: p.status, count: p.count })),
  };
}
