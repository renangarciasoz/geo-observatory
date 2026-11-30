/**
 * Outbound fetch for the checker, with the guards from ADR 0010:
 * http(s) only, default ports only, every resolved address checked against
 * lib/ip.ts before the socket opens (so DNS rebinding cannot slip through),
 * at most 3 redirects with the same checks on each hop, a 10 s budget for
 * the whole thing, and a size cap on the body.
 *
 * Two entry points share the same request path: fetchPage (HTML, 3 MB) and
 * fetchText (robots.txt, llms.txt, sitemaps; 512 KB, never throws on an HTTP
 * status). Bodies are returned to the caller as strings and never written
 * anywhere.
 */
import { lookup as dnsLookup } from "node:dns";
import { isIP } from "node:net";
import type { LookupFunction } from "node:net";
import { Agent, fetch as undiciFetch } from "undici";
import { isAllowedPort, isBlockedAddress } from "./ip";

export const USER_AGENT = "geo-observatory-checker/0.2 (+https://github.com/renangarciasoz/geo-observatory)";
export const MAX_BYTES = 3 * 1024 * 1024;
export const MAX_TEXT_BYTES = 512 * 1024;
export const TIMEOUT_MS = 10_000;
export const MAX_REDIRECTS = 3;

export type FetchErrorCode =
  | "invalid_url"
  | "unsupported_scheme"
  | "blocked_address"
  | "blocked_port"
  | "dns"
  | "timeout"
  | "connection"
  | "tls"
  | "too_many_redirects"
  | "http_error"
  | "not_html"
  | "unknown";

export class FetchError extends Error {
  code: FetchErrorCode;
  status?: number;
  /** The redirect chain up to the failure, for the blockers block. */
  hops: Hop[];
  constructor(code: FetchErrorCode, message: string, status?: number, hops: Hop[] = []) {
    super(message);
    this.code = code;
    this.status = status;
    this.hops = hops;
  }
}

export interface Hop {
  url: string;
  status: number;
}

export interface FetchedPage {
  finalUrl: string;
  status: number;
  contentType: string;
  html: string;
  bytes: number;
  truncated: boolean;
  redirects: number;
  /** Every redirect response on the way, in order. */
  hops: Hop[];
  /** A few response headers the blocker rules read. Lower-case keys. */
  headers: { "x-robots-tag": string | null; "last-modified": string | null; link: string | null };
  elapsedMs: number;
}

export interface FetchedText {
  finalUrl: string;
  status: number;
  text: string;
  truncated: boolean;
  hops: Hop[];
}

type LookupCallback = (err: NodeJS.ErrnoException | null, address?: unknown, family?: number) => void;

/** Resolves a hostname and refuses to hand back any address the checker must not reach. */
function safeLookup(hostname: string, options: { all?: boolean }, callback: LookupCallback): void {
  dnsLookup(hostname, { all: true, verbatim: true }, (err, addresses) => {
    if (err) return callback(err);
    const list = addresses as { address: string; family: number }[];
    if (!list.length) {
      const notFound: NodeJS.ErrnoException = new Error(`no address for ${hostname}`);
      notFound.code = "ENOTFOUND";
      return callback(notFound);
    }
    const loopback = localTargetsAllowed() && isLoopbackHost(hostname);
    if (!loopback && list.some((a) => isBlockedAddress(a.address))) {
      const blocked: NodeJS.ErrnoException = new Error("address not allowed");
      blocked.code = "EBLOCKED";
      return callback(blocked);
    }
    if (options.all) return callback(null, list);
    return callback(null, list[0].address, list[0].family);
  });
}

const agent = new Agent({
  connect: {
    timeout: 5_000,
    lookup: safeLookup as unknown as LookupFunction,
  },
  headersTimeout: TIMEOUT_MS,
  bodyTimeout: TIMEOUT_MS,
});

/** Normalises user input into a URL the checker is willing to fetch. */
export function parseTargetUrl(input: string): URL {
  const trimmed = input.trim();
  if (!trimmed) throw new FetchError("invalid_url", "Paste a web address first.");
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`;
  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    throw new FetchError("invalid_url", "That doesn't look like a web address.");
  }
  assertAllowedUrl(url);
  url.hash = "";
  return url;
}

/**
 * The one exception to the address rules: a checker started with
 * ALLOW_LOCAL_TARGETS=1 may fetch its own loopback host (the CI job checks
 * the built site on localhost; docs/accessibility.md). Loopback only, never
 * private ranges or the metadata address, and never set in production.
 */
export function localTargetsAllowed(): boolean {
  return process.env.ALLOW_LOCAL_TARGETS === "1";
}

export function isLoopbackHost(host: string): boolean {
  return host === "localhost" || host === "127.0.0.1" || host === "::1";
}

export function assertAllowedUrl(url: URL): void {
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new FetchError("unsupported_scheme", "Only http and https links can be checked.");
  }
  const host = url.hostname.replace(/^\[|\]$/g, "");
  const localOk = localTargetsAllowed() && isLoopbackHost(host);
  if (!localOk && !isAllowedPort(url.port, url.protocol)) {
    throw new FetchError("blocked_port", "We can only check pages on the standard web ports.");
  }
  if (!host || (!localOk && (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")))) {
    throw new FetchError("blocked_address", "We can only check public web pages.");
  }
  if (!localOk && isIP(host) && isBlockedAddress(host)) {
    throw new FetchError("blocked_address", "We can only check public web pages.");
  }
  if (url.username || url.password) {
    throw new FetchError("invalid_url", "Links with a username or password can't be checked.");
  }
}

function classify(err: unknown, hops: Hop[]): FetchError {
  if (err instanceof FetchError) {
    if (!err.hops.length) err.hops = hops;
    return err;
  }
  const e = err as { name?: string; code?: string; cause?: { code?: string; name?: string; message?: string }; message?: string };
  const code = e.cause?.code ?? e.code ?? "";
  const name = e.cause?.name ?? e.name ?? "";
  const message = `${e.cause?.message ?? ""} ${e.message ?? ""}`.toLowerCase();
  if (code === "EBLOCKED") return new FetchError("blocked_address", "We can only check public web pages.", undefined, hops);
  if (name === "TimeoutError" || name === "AbortError" || code === "UND_ERR_CONNECT_TIMEOUT" || code === "UND_ERR_HEADERS_TIMEOUT" || code === "UND_ERR_BODY_TIMEOUT") {
    return new FetchError("timeout", `The page didn't answer within ${TIMEOUT_MS / 1000} seconds.`, undefined, hops);
  }
  if (code === "ENOTFOUND" || code === "EAI_AGAIN") return new FetchError("dns", "We couldn't find that site. Check the address.", undefined, hops);
  if (code.startsWith("ERR_TLS") || code === "CERT_HAS_EXPIRED" || code === "DEPTH_ZERO_SELF_SIGNED_CERT" || code === "UNABLE_TO_VERIFY_LEAF_SIGNATURE" || message.includes("certificate") || message.includes("ssl")) {
    return new FetchError("tls", "The site's HTTPS certificate failed to verify.", undefined, hops);
  }
  if (code === "ECONNREFUSED" || code === "ECONNRESET" || code === "EHOSTUNREACH" || code === "ENETUNREACH" || code === "UND_ERR_SOCKET") {
    return new FetchError("connection", "The site refused or dropped the connection.", undefined, hops);
  }
  return new FetchError("unknown", "We couldn't fetch this page.", undefined, hops);
}

function charsetFrom(contentType: string): string {
  const match = /charset=["']?([\w.-]+)/i.exec(contentType);
  return match ? match[1].toLowerCase() : "utf-8";
}

function decode(bytes: Uint8Array, contentType: string): string {
  const label = charsetFrom(contentType);
  try {
    return new TextDecoder(label, { fatal: false }).decode(bytes);
  } catch {
    return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
  }
}

async function readCapped(body: ReadableStream<Uint8Array>, signal: AbortSignal, max: number): Promise<{ bytes: Uint8Array; truncated: boolean }> {
  const reader = body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  let truncated = false;
  for (;;) {
    if (signal.aborted) throw new FetchError("timeout", `The page didn't answer within ${TIMEOUT_MS / 1000} seconds.`);
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    if (total + value.byteLength > max) {
      chunks.push(value.subarray(0, max - total));
      total = max;
      truncated = true;
      await reader.cancel().catch(() => undefined);
      break;
    }
    chunks.push(value);
    total += value.byteLength;
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { bytes: out, truncated };
}

export interface FetchOptions {
  /** Ask caches along the way for a fresh copy (a re-check). A CDN may still serve an old one. */
  fresh?: boolean;
}

interface Requested {
  res: Awaited<ReturnType<typeof undiciFetch>>;
  url: URL;
  hops: Hop[];
  signal: AbortSignal;
}

/** The redirect loop shared by both fetchers. Every hop goes through assertAllowedUrl and the safe lookup. */
async function request(target: URL, accept: string, options: FetchOptions): Promise<Requested> {
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  let url = target;
  const hops: Hop[] = [];
  try {
    for (;;) {
      assertAllowedUrl(url);
      const res = await undiciFetch(url, {
        dispatcher: agent,
        redirect: "manual",
        signal,
        headers: {
          "user-agent": USER_AGENT,
          accept,
          "accept-language": "en",
          ...(options.fresh ? { "cache-control": "no-cache", pragma: "no-cache" } : {}),
        },
      });
      if ([301, 302, 303, 307, 308].includes(res.status)) {
        await res.body?.cancel().catch(() => undefined);
        hops.push({ url: url.toString(), status: res.status });
        const location = res.headers.get("location");
        if (!location) throw new FetchError("http_error", `The page redirected without a destination (${res.status}).`, res.status, hops);
        if (hops.length > MAX_REDIRECTS) throw new FetchError("too_many_redirects", "Too many redirects.", res.status, hops);
        url = new URL(location, url);
        url.hash = "";
        continue;
      }
      return { res, url, hops, signal };
    }
  } catch (err) {
    throw classify(err, hops);
  }
}

export async function fetchPage(target: URL, options: FetchOptions = {}): Promise<FetchedPage> {
  const started = Date.now();
  const { res, url, hops, signal } = await request(target, "text/html,application/xhtml+xml;q=0.9,*/*;q=0.1", options);
  try {
    const contentType = res.headers.get("content-type") ?? "";
    const declaredLength = Number(res.headers.get("content-length") ?? 0);
    if (res.status >= 400) {
      await res.body?.cancel().catch(() => undefined);
      throw new FetchError("http_error", `The page returned an error (${res.status}).`, res.status, hops);
    }
    const { bytes, truncated } = res.body
      ? await readCapped(res.body as ReadableStream<Uint8Array>, signal, MAX_BYTES)
      : { bytes: new Uint8Array(0), truncated: false };
    const html = decode(bytes, contentType);
    const isHtml =
      /text\/html|application\/xhtml\+xml/i.test(contentType) ||
      (!contentType && /^\s*(<!doctype html|<html|<head|<body|<div|<p)/i.test(html.slice(0, 2048)));
    if (!isHtml) {
      throw new FetchError("not_html", "We only measure HTML pages.", res.status, hops);
    }
    return {
      finalUrl: url.toString(),
      status: res.status,
      contentType,
      html,
      bytes: bytes.byteLength,
      truncated: truncated || declaredLength > MAX_BYTES,
      redirects: hops.length,
      hops,
      headers: { "x-robots-tag": res.headers.get("x-robots-tag"), "last-modified": res.headers.get("last-modified"), link: res.headers.get("link") },
      elapsedMs: Date.now() - started,
    };
  } catch (err) {
    throw classify(err, hops);
  }
}

/**
 * Fetches a small text resource (robots.txt, llms.txt, a sitemap). Never
 * throws on an HTTP status: a 404 is a meaningful answer for these files.
 * Network and address errors still throw a FetchError.
 */
export async function fetchText(target: URL, options: FetchOptions = {}): Promise<FetchedText> {
  const { res, url, hops, signal } = await request(target, "text/plain,text/xml,application/xml,text/html;q=0.5,*/*;q=0.1", options);
  try {
    if (res.status >= 400 || !res.body) {
      await res.body?.cancel().catch(() => undefined);
      return { finalUrl: url.toString(), status: res.status, text: "", truncated: false, hops };
    }
    const { bytes, truncated } = await readCapped(res.body as ReadableStream<Uint8Array>, signal, MAX_TEXT_BYTES);
    return { finalUrl: url.toString(), status: res.status, text: decode(bytes, res.headers.get("content-type") ?? ""), truncated, hops };
  } catch (err) {
    throw classify(err, hops);
  }
}

/** The dataset's fetcher used these strings to recognise bot challenges. */
const JS_CHALLENGE_SIGNATURES = [
  "just a moment",
  "checking your browser",
  "enable javascript",
  "cf-browser-verification",
  "challenge-platform",
  "ray id",
  "_cf_chl",
  "managed by cloudflare",
  "attention required",
  "access denied",
  "please verify you are a human",
];

export function looksLikeChallenge(html: string): boolean {
  const head = html.slice(0, 4096).toLowerCase();
  return JS_CHALLENGE_SIGNATURES.some((sig) => head.includes(sig));
}

const VIDEO_HOSTS = ["youtube.com", "youtu.be", "vimeo.com", "tiktok.com", "dailymotion.com", "twitch.tv"];

export function isVideoHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return VIDEO_HOSTS.some((v) => host === v || host.endsWith(`.${v}`));
}
