/**
 * WebMCP on this site (docs/seo-geo.md, EXPERIMENT): one tool, check_url,
 * registered only when the browser exposes the API. The tool calls the
 * checker and returns its summary; it navigates nowhere, stores nothing and
 * changes nothing on the page. Without the API the page is the same page.
 *
 * Feature detection follows the current draft (document.modelContext) and
 * the first Chrome builds (navigator.modelContext). Spec, checked 2026-11-30:
 * https://webmachinelearning.github.io/webmcp/ ; Chrome's origin trial from
 * Chrome 149: https://developer.chrome.com/docs/ai/webmcp
 */

/** The part of the ModelContext interface this site uses. */
export interface ModelContextLike {
  registerTool: (tool: {
    name: string;
    description: string;
    inputSchema: Record<string, unknown>;
    execute: (input: { url?: string }) => Promise<unknown>;
    annotations?: Record<string, unknown>;
  }) => unknown;
}

export const CHECK_URL_TOOL = {
  name: "check_url",
  description:
    "Checks one public web page the way geo-observatory does: technical blockers, the data-backed checks against the pages AI answers relied on, a readiness score with its composition, and the accessibility checks for people and for agents. Read-only: nothing is stored.",
  inputSchema: {
    type: "object",
    properties: { url: { type: "string", description: "The page to check, http or https." } },
    required: ["url"],
  },
  annotations: { readOnlyHint: true },
};

/** The API object if the browser has one, under either name, else null. */
export function detectModelContext(scope: { document?: unknown; navigator?: unknown } | undefined): ModelContextLike | null {
  if (!scope) return null;
  const doc = scope.document as { modelContext?: unknown } | undefined;
  const nav = scope.navigator as { modelContext?: unknown } | undefined;
  const ctx = doc?.modelContext ?? nav?.modelContext;
  return ctx && typeof (ctx as ModelContextLike).registerTool === "function" ? (ctx as ModelContextLike) : null;
}

export interface CheckSummary {
  url: string;
  /** The overall readiness score (ADR 0027). */
  score: number | null;
  /** The four category scores, when the server returns them. */
  categories: Record<string, number | null> | null;
  checklist: string | null;
  blockers: string[];
  people: string | null;
  agents: string | null;
  error?: string;
}

/** The tool's result: a small summary of the checker's answer, never the page. */
export function summarize(body: unknown): CheckSummary {
  const b = body as {
    ok?: boolean;
    error?: { code?: string; message?: string };
    input?: { finalUrl?: string; url?: string };
    score?: { value?: number };
    overall?: { value?: number; categories?: { id: string; score: number | null }[] };
    checklist?: { line?: string };
    issues?: { found?: boolean; title?: string; evidence?: string }[];
    a11y?: { counts?: Record<string, number>; agents?: { line?: string } };
  };
  if (!b || !b.ok) return { url: "", score: null, categories: null, checklist: null, blockers: [], people: null, agents: null, error: b?.error?.message ?? "The check failed." };
  const c = b.a11y?.counts;
  const overall = typeof b.overall?.value === "number" ? b.overall.value : typeof b.score?.value === "number" ? b.score.value : null;
  return {
    url: b.input?.finalUrl ?? b.input?.url ?? "",
    score: overall,
    categories: b.overall?.categories ? Object.fromEntries(b.overall.categories.map((x) => [x.id, x.score])) : null,
    checklist: b.checklist?.line ?? null,
    blockers: (b.issues ?? []).filter((i) => i.found).map((i) => `${i.title ?? ""}${i.evidence ? `: ${i.evidence}` : ""}`),
    people: c ? `${c.fail ?? 0} failing, ${c.needs_review ?? 0} need review, ${c.pass ?? 0} passed` : null,
    agents: b.a11y?.agents?.line ?? null,
  };
}

/**
 * Registers check_url when the API exists. Returns true when registered. No
 * API, or a throwing API, leaves the page untouched and returns false.
 */
export function registerCheckUrl(ctx: ModelContextLike | null, fetchFn: (input: string) => Promise<{ json: () => Promise<unknown> }>): boolean {
  if (!ctx) return false;
  try {
    ctx.registerTool({
      ...CHECK_URL_TOOL,
      execute: async ({ url }) => {
        if (!url || typeof url !== "string") return { error: "Pass a url." };
        const res = await fetchFn(`/api/check?url=${encodeURIComponent(url)}`);
        return summarize(await res.json());
      },
    });
    return true;
  } catch {
    return false;
  }
}
