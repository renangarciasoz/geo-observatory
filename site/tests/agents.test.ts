import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { a11yReport, type AgentsContext } from "@/lib/a11y";
import { AGENT_FETCHERS, AGENT_RULES, llmsShape } from "@/lib/a11y/agents";
import { PROBES, type ProbeResult } from "@/lib/a11y/probeSpecs";
import { summarizeA11y, tallyLine } from "@/lib/a11y/summary";
import type { A11yResult, AgentsReport } from "@/lib/a11y/types";
import { httpIssue, runBlockers, type Issue } from "@/lib/blockers";
import { blockerDoc } from "@/lib/pageDoc";

const FIXTURES = path.resolve(__dirname, "fixtures", "agents");
const load = (name: string) => readFileSync(path.join(FIXTURES, `${name}.html`), "utf8");

const ALLOW_ALL = "User-agent: *\nAllow: /\n";
const GOOD_LLMS = "# Example\n\n> A site about examples.\n\n## Docs\n\n- [Guide](https://example.com/guide.md): the guide\n";

function probe(id: ProbeResult["id"], status = 404, contentType = "", head = ""): ProbeResult {
  return { id, url: `https://example.com${id === "page_md" ? "/guide.md" : PROBES.find((p) => p.id === id)!.path}`, status, contentType, head };
}
const NO_PROBES = PROBES.map((p) => probe(p.id));

function issuesFor(html: string, status = 200, hops: { url: string; status: number }[] = [], robots = ALLOW_ALL): Issue[] {
  return runBlockers({ url: "https://example.com/guide", finalUrl: "https://example.com/guide", status, hops, xRobotsTag: null, html, doc: blockerDoc(html), robots: { status: 200, text: robots } });
}

function ctx(html: string, over: Partial<AgentsContext> = {}): AgentsContext {
  return {
    mode: "url",
    finalUrl: "https://example.com/guide",
    issues: issuesFor(html),
    robots: { status: 200, text: ALLOW_ALL },
    llms: { status: 404, text: "" },
    linkHeader: null,
    probes: NO_PROBES,
    basis: "html",
    ...over,
  };
}

function agents(name: string, over: Partial<AgentsContext> = {}): AgentsReport {
  const html = load(name);
  return a11yReport(html, ctx(html, over)).agents!;
}
const byId = (report: AgentsReport, id: string): A11yResult => [...report.read, ...report.act, ...report.declare].find((r) => r.id === id)!;
const notes = (r: A11yResult) => r.items.map((i) => i.note ?? "");

describe("agents rules: metadata and the tally (ADR 0024)", () => {
  it("has 4 Read, 9 Act and 5 Declare rules, each tagged and sourced; Declare is all EXPERIMENT", () => {
    const by = (g: string) => AGENT_RULES.filter((r) => r.subgroup === g);
    expect(by("read")).toHaveLength(4);
    expect(by("act")).toHaveLength(9);
    expect(by("declare")).toHaveLength(5);
    for (const r of AGENT_RULES) {
      expect(r.group).toBe("agents");
      expect(["STANDARD", "EXPERIMENT"]).toContain(r.tag);
      expect(r.source.url).toMatch(/^https:\/\//);
      expect(r.source.checked).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(`${r.fix} ${r.what}`).not.toMatch(/overlay|widget|spoof|bypass the wall/i);
    }
    expect(by("declare").every((r) => r.tag === "EXPERIMENT")).toBe(true);
    expect(by("read").every((r) => r.tag === "STANDARD")).toBe(true);
  });

  it("prints the tally exactly as specced, pass counts over totals, and labels it not proven", () => {
    const a = agents("clean", { llms: { status: 200, text: GOOD_LLMS } });
    expect(a.line).toMatch(/^Read \d of 4 · Act \d of 9 · Declare \d of 5$/);
    expect(a.line).toBe("Read 4 of 4 · Act 9 of 9 · Declare 5 of 5");
    expect(a.label).toBe("Not proven to change agent success yet. See the benchmark.");
    expect(tallyLine({ read: { pass: 1, total: 4 }, act: { pass: 7, total: 9 }, declare: { pass: 0, total: 5 } })).toBe("Read 1 of 4 · Act 7 of 9 · Declare 0 of 5");
    expect(a.basis).toBe("html");
    expect(a.act.every((r) => r.basis === "html")).toBe(true);
  });

  it("the readiness score and the checklist never import the agents module", () => {
    for (const file of ["score.ts", "checklist.ts", "compare.ts", "actions.ts"]) {
      const src = readFileSync(path.resolve(__dirname, "..", "lib", file), "utf8");
      expect(src, file).not.toMatch(/a11y|accessib|agents/i);
    }
  });

  it("keeps the per-page summary to tallies and rule ids", () => {
    const html = load("act_names");
    const s = summarizeA11y(a11yReport(html, ctx(html)));
    expect(s.agents?.read).toEqual({ pass: 4, total: 4 });
    expect(s.agents?.act.pass).toBe(8);
    expect(s.agents?.failing).toEqual(["act_names"]);
    expect(JSON.stringify(s)).not.toContain("<button");
  });
});

describe("Read", () => {
  it("passes a readable page and names the fetchers it evaluated", () => {
    const a = agents("clean");
    expect(byId(a, "read_content").status).toBe("pass");
    const robots = byId(a, "read_robots");
    expect(robots.status).toBe("pass");
    for (const t of AGENT_FETCHERS) expect(robots.note).toContain(t);
    expect(byId(a, "read_wall").status).toBe("pass");
    expect(byId(a, "read_wall").note).toContain("treat browsers differently");
    expect(byId(a, "read_reachable").status).toBe("pass");
  });

  it("robots.txt: a disallow for an agent fetcher fails with the line as evidence; a search-only disallow does not", () => {
    const a = agents("clean", { robots: { status: 200, text: "User-agent: Google-Agent\nDisallow: /guide\n\nUser-agent: OAI-SearchBot\nDisallow: /\n" } });
    const r = byId(a, "read_robots");
    expect(r.status).toBe("fail");
    expect(r.count).toBe(1);
    expect(notes(r)[0]).toContain("Google-Agent");
    expect(r.items[0].snippet).toContain("line 2: Disallow: /guide");
    expect(byId(agents("clean", { robots: { status: 404, text: "" } }), "read_robots").status).toBe("pass");
    expect(byId(agents("clean", { robots: null }), "read_robots").status).toBe("not_checked");
  });

  it("bot wall: a challenge page fails with the markers as evidence; a captcha on a page with content needs review", () => {
    const hard = byId(agents("read_wall", { issues: issuesFor(load("read_wall"), 403) }), "read_wall");
    expect(hard.status).toBe("fail");
    expect(hard.items.map((i) => i.snippet).join(" ")).toContain("Cloudflare challenge");
    expect(hard.items.map((i) => i.snippet).join(" ")).toContain("verify you are human");
    expect(hard.items.some((i) => i.snippet.includes("403"))).toBe(true);
    const soft = byId(agents("read_wall_soft"), "read_wall");
    expect(soft.status).toBe("needs_review");
    expect(notes(soft)[0]).toContain("still serves its content");
  });

  it("reachable: a 404 fails, three hops need review", () => {
    const html = load("clean");
    const missing = a11yReport(html, ctx(html, { issues: [httpIssue(404, [], "https://example.com/guide")] })).agents!;
    expect(byId(missing, "read_reachable").status).toBe("fail");
    const hops = [
      { url: "http://example.com/g", status: 301 },
      { url: "https://example.com/g", status: 301 },
      { url: "https://example.com/g/", status: 302 },
    ];
    const long = a11yReport(html, ctx(html, { issues: issuesFor(html, 200, hops) })).agents!;
    expect(byId(long, "read_reachable").status).toBe("needs_review");
  });

  it("a draft runs no Read rule", () => {
    const html = load("clean");
    const a = a11yReport(html, ctx(html, { mode: "draft", finalUrl: "", probes: [], llms: null, robots: null })).agents!;
    expect(a.read.every((r) => r.status === "not_checked")).toBe(true);
    expect(a.line.startsWith("Read 0 of 4")).toBe(true);
  });
});

describe("Act, from the HTML", () => {
  it("names: unnamed controls fail and show as role with empty quotes", () => {
    const r = byId(agents("act_names"), "act_names");
    expect(r.status).toBe("fail");
    expect(r.count).toBe(3);
    expect(r.items.map((i) => i.snippet)).toEqual(['- button ""', '- link ""', '- textbox ""']);
  });

  it("clickable containers without a role fail; one with a role passes", () => {
    const r = byId(agents("act_clickable"), "act_clickable");
    expect(r.status).toBe("fail");
    expect(notes(r)).toEqual(["onclick attribute, no role", 'tabindex="0", no role', "htmx request attribute, no role"]);
  });

  it("icon-only controls with generic names need review; a descriptive label or title passes", () => {
    const r = byId(agents("act_icons"), "act_icons");
    expect(r.status).toBe("needs_review");
    expect(notes(r)).toEqual(['icon-only control named "icon"', 'icon-only control named "menu_open"', 'icon-only control named "hamburger.svg"']);
  });

  it("hover menus: a submenu with no toggle needs review; one with a button and an expanded state passes", () => {
    const r = byId(agents("act_hover"), "act_hover");
    expect(r.status).toBe("needs_review");
    expect(r.count).toBe(1);
    expect(r.items[0].snippet).toContain("Products");
  });

  it("forms: unlabelled fails, untyped and no submit need review, a good form is summarised", () => {
    const r = byId(agents("act_forms"), "act_forms");
    expect(r.status).toBe("fail");
    expect(r.items.map((i) => [i.selector, i.severity])).toEqual([
      ["form#unlabelled", "fail"],
      ["form#untyped", "needs_review"],
      ["form#nosubmit", "needs_review"],
    ]);
  });

  it("state in the URL: a search form with POST and tabs without links need review; a GET filter form passes", () => {
    const r = byId(agents("act_state_url"), "act_state_url");
    expect(r.status).toBe("needs_review");
    expect(r.tag).toBe("EXPERIMENT");
    expect(notes(r)).toEqual(["a search or filter form that submits with POST, so its result has no address", "2 tabs with no URL of their own"]);
  });

  it("pagination: infinite scroll with no next link needs review; a page without markers passes", () => {
    expect(byId(agents("act_pagination"), "act_pagination").status).toBe("needs_review");
    expect(byId(agents("clean"), "act_pagination").status).toBe("pass");
  });

  it("dialogs: no name fails; no aria-modal and no close control need review; a hidden modal with a name and a close passes", () => {
    const r = byId(agents("act_dialogs"), "act_dialogs");
    expect(r.status).toBe("fail");
    expect(notes(r)).toEqual([
      "no name",
      "a dialog role with no aria-modal, so agents cannot tell whether the page behind it is usable",
      "open at load with no close control an agent can name",
      "no name",
      "open at load with no close control an agent can name",
    ]);
  });

  it("label in name: a label that drops the visible text fails; one that contains it passes", () => {
    const r = byId(agents("act_label_in_name"), "act_label_in_name");
    expect(r.status).toBe("fail");
    expect(notes(r)).toEqual(['visible "send", named "submit the form"']);
  });

  it("rendered HTML carries its own basis label", () => {
    const html = load("clean");
    const a = a11yReport(html, ctx(html, { basis: "rendered-html" })).agents!;
    expect(a.basis).toBe("rendered-html");
    expect(a.act.every((r) => r.basis === "rendered-html")).toBe(true);
  });
});

describe("Declare, all experiments", () => {
  it("never fails: a bare page is none found or not detectable", () => {
    const a = agents("bare");
    expect(a.declare.map((r) => r.status)).toEqual(["not_checked", "none", "none", "none", "none"]);
    expect(byId(a, "declare_webmcp").note).toContain("not detectable without a browser");
    expect(a.tally.declare).toEqual({ pass: 0, total: 5 });
  });

  it("WebMCP: a declarative form passes with its parameters; script registration needs review, never none", () => {
    const d = byId(agents("clean"), "declare_webmcp");
    expect(d.status).toBe("pass");
    expect(d.items[0].snippet).toContain('tool "search_site"');
    expect(d.items[0].note).toContain("q");
    const s = byId(agents("declare_webmcp"), "declare_webmcp");
    expect(s.status).toBe("needs_review");
    expect(notes(s)[0]).toContain("not verified without a browser");
  });

  it("llms.txt: the shape passes, a file without a heading needs review, a 404 is none found", () => {
    expect(llmsShape(GOOD_LLMS)).toMatchObject({ ok: true, title: "Example", sections: 1, links: 1 });
    expect(llmsShape("Just some text\n- [a](b)").problem).toContain("level-1 heading");
    expect(byId(agents("bare", { llms: { status: 200, text: GOOD_LLMS } }), "declare_llms").status).toBe("pass");
    expect(byId(agents("bare", { llms: { status: 200, text: "hello" } }), "declare_llms").status).toBe("needs_review");
    expect(byId(agents("bare"), "declare_llms").status).toBe("none");
  });

  it("markdown: a link relation, a Link header or a .md twin answering markdown passes", () => {
    expect(byId(agents("clean"), "declare_markdown").note).toContain("/guide.md");
    expect(byId(agents("bare", { linkHeader: '</guide.md>; rel="alternate"; type="text/markdown"' }), "declare_markdown").status).toBe("pass");
    const twin = agents("bare", { probes: [...NO_PROBES.filter((p) => p.id !== "page_md"), probe("page_md", 200, "text/markdown", "# Guide")] });
    expect(byId(twin, "declare_markdown").status).toBe("pass");
    expect(byId(agents("bare"), "declare_markdown").note).toContain("answered 404");
  });

  it("cards: a service description link or a JSON card at a draft path passes and names the draft", () => {
    expect(byId(agents("clean"), "declare_cards").status).toBe("pass");
    const card = agents("bare", { probes: NO_PROBES.map((p) => (p.id === "a2a_card" ? probe("a2a_card", 200, "application/json", '{"name":"Example agent","capabilities":{}}') : p)) });
    const r = byId(card, "declare_cards");
    expect(r.status).toBe("pass");
    expect(r.items[0].snippet).toContain('name "Example agent"');
    expect(r.items[0].note).toContain("A2A protocol 1.0");
    expect(byId(agents("bare"), "declare_cards").note).toContain("/.well-known/mcp-server-card");
  });

  it("actions: a same-host target passes without being fetched; another host needs review", () => {
    const good = byId(agents("clean"), "declare_actions");
    expect(good.status).toBe("pass");
    expect(good.items[0].note).toBe("target on this host, not fetched");
    const mixed = byId(agents("declare_actions"), "declare_actions");
    expect(mixed.status).toBe("needs_review");
    expect(notes(mixed)).toEqual(["target on another host", "target on this host, not fetched"]);
  });
});

describe("the probe list", () => {
  it("is small, fixed and names a draft for every path", () => {
    expect(PROBES).toHaveLength(6);
    for (const p of PROBES) {
      expect(p.draft.length).toBeGreaterThan(5);
      expect(p.source).toMatch(/^https:\/\//);
    }
    expect(PROBES.filter((p) => p.path !== "page").every((p) => p.path.startsWith("/"))).toBe(true);
  });
});
