/**
 * The well-known probes behind the Declare checks (docs/accessibility.md,
 * A-D3 and A-D4): the fixed list, each path naming the draft it comes from,
 * and the result shape. No network here, so the browser and the rules can
 * import it; the fetching is in probes.ts (server only).
 */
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

export function probeSpec(id: ProbeSpec["id"]): ProbeSpec {
  return PROBES.find((p) => p.id === id)!;
}
