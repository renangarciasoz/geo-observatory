import { describe, expect, it } from "vitest";
import { CHECK_URL_TOOL, detectModelContext, registerCheckUrl, summarize, type ModelContextLike } from "@/lib/webmcp";

const noFetch = async () => {
  throw new Error("fetch must not be called at registration");
};

describe("WebMCP check_url (docs/seo-geo.md, EXPERIMENT)", () => {
  it("does nothing when the API is missing: no throw, no fetch, false", () => {
    expect(detectModelContext(undefined)).toBeNull();
    expect(detectModelContext({})).toBeNull();
    expect(detectModelContext({ document: {}, navigator: {} })).toBeNull();
    expect(detectModelContext({ document: { modelContext: { registerTool: "not a function" } } })).toBeNull();
    expect(registerCheckUrl(null, noFetch)).toBe(false);
  });

  it("finds the API on document first, then on navigator", () => {
    const onDocument = { registerTool: () => undefined };
    const onNavigator = { registerTool: () => undefined };
    expect(detectModelContext({ document: { modelContext: onDocument }, navigator: { modelContext: onNavigator } })).toBe(onDocument);
    expect(detectModelContext({ document: {}, navigator: { modelContext: onNavigator } })).toBe(onNavigator);
  });

  it("registers one read-only tool that calls the checker and returns a summary, nothing else", async () => {
    const registered: Parameters<ModelContextLike["registerTool"]>[0][] = [];
    const ctx: ModelContextLike = { registerTool: (t) => registered.push(t) };
    const calls: string[] = [];
    const fetchFn = async (input: string) => {
      calls.push(input);
      return {
        json: async () => ({
          ok: true,
          input: { url: "https://example.com/x", finalUrl: "https://example.com/x" },
          score: { value: 61 },
          checklist: { line: "Blockers: 0 of 7 found · Data-backed checks: 2 of 3 passing" },
          issues: [
            { id: "http", found: false, title: "HTTP" },
            { id: "canonical", found: true, title: "Canonical points elsewhere", evidence: "<link rel=canonical>" },
          ],
          a11y: { counts: { fail: 1, needs_review: 2, pass: 13 }, agents: { line: "Read 4 of 4 · Act 8 of 9 · Declare 0 of 5" } },
        }),
      };
    };
    expect(registerCheckUrl(ctx, fetchFn)).toBe(true);
    expect(registered).toHaveLength(1);
    expect(registered[0].name).toBe(CHECK_URL_TOOL.name);
    expect(registered[0].annotations).toEqual({ readOnlyHint: true });
    expect(calls).toEqual([]);
    const out = (await registered[0].execute({ url: "https://example.com/x" })) as ReturnType<typeof summarize>;
    expect(calls).toEqual(["/api/check?url=https%3A%2F%2Fexample.com%2Fx"]);
    expect(out.score).toBe(61);
    expect(out.blockers).toEqual(["Canonical points elsewhere: <link rel=canonical>"]);
    expect(out.people).toBe("1 failing, 2 need review, 13 passed");
    expect(out.agents).toBe("Read 4 of 4 · Act 8 of 9 · Declare 0 of 5");
    expect(JSON.stringify(out)).not.toContain("<html");
  });

  it("returns an error object for a missing url or a failed check, and false when the API throws", async () => {
    const registered: Parameters<ModelContextLike["registerTool"]>[0][] = [];
    registerCheckUrl({ registerTool: (t) => registered.push(t) }, async () => ({ json: async () => ({ ok: false, error: { code: "blocked_page", message: "This site blocked our crawler." } }) }));
    expect(await registered[0].execute({})).toEqual({ error: "Pass a url." });
    expect(((await registered[0].execute({ url: "https://example.com" })) as ReturnType<typeof summarize>).error).toBe("This site blocked our crawler.");
    expect(
      registerCheckUrl(
        {
          registerTool: () => {
            throw new TypeError("bad schema");
          },
        },
        noFetch,
      ),
    ).toBe(false);
  });
});
