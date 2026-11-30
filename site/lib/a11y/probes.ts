/**
 * Fetches the well-known probes (probeSpecs.ts): one GET each through the
 * same SSRF rules, size cap and timeout as every other fetch (ADR 0010),
 * inside the one page check the rate limit counts. No crawling: nothing
 * found in a probe is followed. Host-level probes are cached per host for
 * ten minutes so a site run asks each host once; the page's own markdown
 * twin is probed per page. Server only (undici); the browser imports
 * probeSpecs.ts.
 */
import { fetchText } from "../safeFetch";
import { PROBES, type ProbeResult, type ProbeSpec } from "./probeSpecs";

export { PROBES, probeSpec } from "./probeSpecs";
export type { ProbeResult, ProbeSpec } from "./probeSpecs";

const HOST_TTL_MS = 10 * 60 * 1000;
const MAX_HOSTS = 500;
const HEAD_CHARS = 400;
const hostCache = new Map<string, { at: number; results: ProbeResult[] }>();

function mediaType(text: string, url: string): string {
  // fetchText does not return headers; infer from the body and the path. JSON first, then markdown, then text.
  const t = text.trimStart();
  if (t.startsWith("{") || t.startsWith("[")) return "application/json";
  if (/\.md$/i.test(url) || /^#\s/.test(t) || /^---\n/.test(t)) return "text/markdown";
  if (/^\s*<!doctype html|^\s*<html/i.test(t)) return "text/html";
  return t ? "text/plain" : "";
}

async function probeOne(spec: ProbeSpec, url: URL, fresh: boolean): Promise<ProbeResult> {
  try {
    const r = await fetchText(url, { fresh });
    const ok = r.status >= 200 && r.status < 300;
    return { id: spec.id, url: url.toString(), status: r.status, contentType: ok ? mediaType(r.text, r.finalUrl) : "", head: ok ? r.text.slice(0, HEAD_CHARS) : "" };
  } catch {
    return { id: spec.id, url: url.toString(), status: 0, contentType: "", head: "" };
  }
}

/** Every probe for a page: the host ones from cache when fresh enough, the page one always. */
export async function fetchProbes(pageUrl: URL, fresh = false): Promise<ProbeResult[]> {
  const host = pageUrl.origin;
  const now = Date.now();
  const cached = hostCache.get(host);
  let hostResults: ProbeResult[];
  if (cached && !fresh && now - cached.at < HOST_TTL_MS) {
    hostResults = cached.results;
  } else {
    hostResults = await Promise.all(PROBES.filter((p) => p.path !== "page").map((p) => probeOne(p, new URL(p.path, host), fresh)));
    if (hostCache.size >= MAX_HOSTS) {
      const oldest = [...hostCache.entries()].sort((a, b) => a[1].at - b[1].at)[0];
      if (oldest) hostCache.delete(oldest[0]);
    }
    hostCache.set(host, { at: now, results: hostResults });
  }
  const md = new URL(pageUrl.toString());
  md.hash = "";
  md.search = "";
  md.pathname = md.pathname.endsWith("/") ? `${md.pathname}index.md` : `${md.pathname}.md`;
  const pageSpec = PROBES.find((p) => p.path === "page")!;
  const pageResult = await probeOne(pageSpec, md, fresh);
  return [...hostResults, pageResult];
}
