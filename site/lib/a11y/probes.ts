/**
 * The well-known probes behind the Declare checks (docs/accessibility.md,
 * A-D3 and A-D4): a small fixed list, one GET each through the same SSRF
 * rules, size cap and timeout as every other fetch (ADR 0010), inside the
 * one page check the rate limit counts. No crawling: nothing found in a
 * probe is followed. Host-level probes are cached per host for ten minutes
 * so a site run asks each host once; the page's own markdown twin is
 * probed per page.
 */
import { fetchText } from "../safeFetch";

export interface ProbeSpec {
  id: "mcp_card" | "mcp_card_1649" | "mcp_1960" | "a2a_card" | "openapi" | "page_md";
  /** Path on the host, or "page" for the page URL with .md appended. */
  path: string;
  /** Which draft or convention the path comes from, named in the evidence. */
  draft: string;
  source: string;
}

export const PROBES: ProbeSpec[] = [
  { id: "mcp_card", path: "/.well-known/mcp-server-card", draft: "MCP SEP-2127, latest draft (open pull request)", source: "https://github.com/modelcontextprotocol/modelcontextprotocol/pull/2127" },
  { id: "mcp_card_1649", path: "/.well-known/mcp/server-card.json", draft: "MCP SEP-1649 (proposal)", source: "https://github.com/modelcontextprotocol/modelcontextprotocol/issues/1649" },
  { id: "mcp_1960", path: "/.well-known/mcp", draft: "MCP SEP-1960 (proposal)", source: "https://github.com/modelcontextprotocol/modelcontextprotocol/issues/1960" },
  { id: "a2a_card", path: "/.well-known/agent-card.json", draft: "A2A protocol 1.0 (Linux Foundation)", source: "https://a2a-protocol.org/latest/specification/" },
  { id: "openapi", path: "/openapi.json", draft: "OpenAPI, conventional path", source: "https://spec.openapis.org/oas/latest.html" },
  { id: "page_md", path: "page", draft: "llms.txt v2.1, markdown version of a page", source: "https://llmstxt.org/" },
];

export interface ProbeResult {
  id: ProbeSpec["id"];
  url: string;
  /** 0 when the request failed before a status. */
  status: number;
  /** Lower-case media type without parameters, "" when unknown. */
  contentType: string;
  /** The first part of the body, for the evidence line (a name field, a heading). Never stored. */
  head: string;
}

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

export function probeSpec(id: ProbeSpec["id"]): ProbeSpec {
  return PROBES.find((p) => p.id === id)!;
}
