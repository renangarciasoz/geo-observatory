import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { a11yReport } from "@/lib/a11y";
import { accessibleName } from "@/lib/a11y/accname";
import { computedRole, implicitRole } from "@/lib/a11y/aria";
import { CRITERIA, criterion, criterionFromAxeTag, criterionUrl } from "@/lib/a11y/criteria";
import { COVERED_CRITERIA, NOT_CHECKED, PARTLY_CHECKED } from "@/lib/a11y/notChecked";
import { PEOPLE_RULES, RENDERED_RULES, validAutocomplete } from "@/lib/a11y/rules";
import { countsLine, summarizeA11y } from "@/lib/a11y/summary";
import { treeLines } from "@/lib/a11y/tree";
import type { A11yResult } from "@/lib/a11y/types";
import { parseHTML } from "linkedom";

const FIXTURES = path.resolve(__dirname, "fixtures", "a11y");
const load = (name: string) => readFileSync(path.join(FIXTURES, `${name}.html`), "utf8");
const run = (name: string) => a11yReport(load(name));
const rule = (report: ReturnType<typeof a11yReport>, id: string): A11yResult => report.people.find((r) => r.id === id)!;
const notes = (r: A11yResult) => r.items.map((i) => i.note ?? "");

describe("accessibility rules: metadata (ADR 0024)", () => {
  it("every rule has a tag, a criterion, a source with a URL and a date, and a plain title", () => {
    for (const r of [...PEOPLE_RULES, ...RENDERED_RULES]) {
      expect(["STANDARD", "EXPERIMENT"]).toContain(r.tag);
      expect(r.source.url).toMatch(/^https:\/\//);
      expect(r.source.checked).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      if (r.id !== "axe") expect(r.criteria.length).toBeGreaterThan(0);
      for (const c of r.criteria) expect(() => criterion(c)).not.toThrow();
      expect(r.title).not.toMatch(/\.(json|ts|tsx|md)\b|ADR \d|site\//);
      expect(r.what.length).toBeGreaterThan(20);
      expect(r.fix.length).toBeGreaterThan(10);
    }
    expect(PEOPLE_RULES).toHaveLength(16);
    expect(RENDERED_RULES).toHaveLength(6);
  });

  it("never recommends an overlay or a widget", () => {
    for (const r of [...PEOPLE_RULES, ...RENDERED_RULES]) expect(`${r.fix} ${r.what}`).not.toMatch(/overlay|widget|plugin/i);
  });

  it("the readiness score never reads the accessibility results", () => {
    const score = readFileSync(path.resolve(__dirname, "..", "lib", "score.ts"), "utf8");
    const checklist = readFileSync(path.resolve(__dirname, "..", "lib", "checklist.ts"), "utf8");
    expect(score).not.toMatch(/a11y|accessib|agents/i);
    expect(checklist).not.toMatch(/a11y|accessib|agents/i);
  });

  it("covers the criteria it says it covers and lists the rest as not checked", () => {
    const fromRules = new Set([...PEOPLE_RULES, ...RENDERED_RULES].flatMap((r) => r.criteria));
    expect(fromRules).toEqual(COVERED_CRITERIA);
    const listed = new Set([...NOT_CHECKED.map((n) => n.criterion.id), ...COVERED_CRITERIA]);
    for (const c of CRITERIA) expect(listed.has(c.id)).toBe(true);
    for (const p of PARTLY_CHECKED) expect(COVERED_CRITERIA.has(p.id)).toBe(true);
  });

  it("maps axe tags to criteria and builds Understanding links", () => {
    expect(criterionFromAxeTag("wcag111")?.id).toBe("1.1.1");
    expect(criterionFromAxeTag("wcag1410")?.id).toBe("1.4.10");
    expect(criterionFromAxeTag("wcag2411")?.name).toBe("Focus Not Obscured (Minimum)");
    expect(criterionFromAxeTag("wcag2aa")).toBeNull();
    expect(criterionFromAxeTag("best-practice")).toBeNull();
    expect(criterionUrl("2.5.8")).toBe("https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html");
    expect(CRITERIA.find((c) => c.id === "4.1.1")).toBeUndefined();
  });
});

describe("accessible names and roles", () => {
  const doc = (html: string) => parseHTML(`<html><body>${html}</body></html>`).document as unknown as Document;

  it("follows the accname order: labelledby, label, host language, content, title", () => {
    const d = doc(
      '<span id="l">From labelledby</span><button aria-labelledby="l" aria-label="From aria-label">Content</button>' +
        '<button aria-label="From aria-label">Content</button><button>Content <img src="x" alt="and alt"></button>' +
        '<label for="i">Field label</label><input id="i" title="Tooltip"><a href="/" title="Only title"></a><input id="p" placeholder="Hint">',
    );
    const buttons = Array.from(d.querySelectorAll("button"));
    expect(accessibleName(buttons[0])).toEqual({ name: "From labelledby", from: "aria-labelledby" });
    expect(accessibleName(buttons[1])).toEqual({ name: "From aria-label", from: "aria-label" });
    expect(accessibleName(buttons[2])).toEqual({ name: "Content and alt", from: "content" });
    expect(accessibleName(d.getElementById("i")!)).toEqual({ name: "Field label", from: "label" });
    expect(accessibleName(d.querySelector("a")!)).toEqual({ name: "Only title", from: "title" });
    expect(accessibleName(d.getElementById("p")!)).toEqual({ name: "Hint", from: "placeholder" });
  });

  it("gives HTML elements their implicit roles and lets a valid explicit role win", () => {
    const d = doc('<a href="/">x</a><a>no href</a><input type="checkbox"><select></select><header></header><main><header></header></main><img alt=""><div role="button bogus">b</div><div role="bogus">c</div>');
    const [withHref, noHref] = Array.from(d.querySelectorAll("a"));
    expect(implicitRole(withHref)).toBe("link");
    expect(implicitRole(noHref)).toBeNull();
    expect(implicitRole(d.querySelector("input")!)).toBe("checkbox");
    expect(implicitRole(d.querySelector("select")!)).toBe("combobox");
    const [topHeader, innerHeader] = Array.from(d.querySelectorAll("header"));
    expect(implicitRole(topHeader)).toBe("banner");
    expect(implicitRole(innerHeader)).toBeNull();
    expect(implicitRole(d.querySelector("img")!)).toBe("presentation");
    const [multi, bogus] = Array.from(d.querySelectorAll("div"));
    expect(computedRole(multi)).toBe("button");
    expect(computedRole(bogus)).toBeNull();
  });

  it("validates autocomplete tokens with the HTML grammar", () => {
    for (const ok of ["email", "shipping street-address", "section-blue billing tel", "work email webauthn", "off", "on", "new-password"]) expect(validAutocomplete(ok)).toBe(true);
    for (const bad of ["phone-number", "work street-address", "email tel", "", "section-x", "webauthn email"]) expect(validAutocomplete(bad)).toBe(false);
  });
});

describe("accessibility rules: one fixture per rule", () => {
  it("passes a clean page on every static rule and marks the rendered ones not checked", () => {
    const r = run("clean");
    expect(r.counts).toEqual({ fail: 0, needs_review: 0, advice: 0, pass: 16, none: 0, not_checked: 0 });
    expect(r.people.filter((x) => x.status === "not_checked").map((x) => x.id)).toEqual(RENDERED_RULES.map((x) => x.id));
    expect(r.tree.unnamedCount).toBe(0);
    expect(r.tree.interactiveCount).toBe(12);
    expect(summarizeA11y(r)).toEqual({ fail: 0, needs_review: 0, advice: 0, failing: [], review: [] });
    expect(countsLine(r.counts)).toBe("0 failing · 16 passed");
    expect(r.caveat.sources).toHaveLength(2);
    expect(r.notChecked.length).toBeGreaterThan(20);
  });

  it("lang: missing on the root and invalid on a part", () => {
    const x = rule(run("lang"), "lang");
    expect(x.status).toBe("fail");
    expect(x.items.map((i) => i.selector)).toEqual(["html", "main > p"]);
    expect(notes(x)[1]).toContain("not a valid language tag");
  });

  it("title: empty", () => {
    const x = rule(run("title"), "title");
    expect(x.status).toBe("fail");
    expect(notes(x)).toEqual(["the title is empty"]);
  });

  it("headings: empty, second h1 and a skipped level, as advice", () => {
    const x = rule(run("headings"), "headings");
    expect(x.status).toBe("advice");
    expect(notes(x)).toEqual(["empty heading", "a second level-1 heading (2 in total)", "level 4 after level 2"]);
  });

  it("image alt: missing, suspicious, image input, area and inline graphic; decoration is fine", () => {
    const x = rule(run("image_alt"), "image_alt");
    expect(x.status).toBe("fail");
    expect(x.count).toBe(5);
    expect(x.items.find((i) => i.note?.includes("IMG_2031"))?.severity).toBe("needs_review");
    expect(x.items.some((i) => i.snippet.includes('alt=""'))).toBe(false);
    expect(rule(run("image_alt"), "link_name").status).toBe("pass");
  });

  it("link name: empty alt, bare svg and an empty role=link fail; alt, aria-label and title pass", () => {
    const x = rule(run("link_name"), "link_name");
    expect(x.status).toBe("fail");
    expect(x.items.map((i) => i.selector)).toEqual(["main > a:nth-of-type(1)", "main > a:nth-of-type(2)", "main > span"]);
  });

  it("button name: icon-only, value-less input and empty role=button fail; nested controls are reported both ways", () => {
    const x = rule(run("button_name"), "button_name");
    expect(x.status).toBe("fail");
    expect(x.count).toBe(5);
    expect(notes(x)).toContain("a link inside this button");
    expect(notes(x)).toContain("a button inside this link");
    expect(x.items.some((i) => i.snippet.includes('aria-label="Menu"'))).toBe(false);
    expect(x.items.some((i) => i.snippet.includes('type="submit"'))).toBe(false);
  });

  it("form labels: unlabelled controls fail, a placeholder only needs review, wrapped and explicit labels pass", () => {
    const x = rule(run("form_labels"), "form_labels");
    expect(x.status).toBe("fail");
    expect(x.count).toBe(6);
    expect(x.items.find((i) => i.note?.includes("placeholder"))?.severity).toBe("needs_review");
    expect(x.items.some((i) => i.snippet.includes("wrapped") || i.snippet.includes("explicit"))).toBe(false);
    expect(x.items.some((i) => i.snippet.includes("hidden"))).toBe(false);
  });

  it("autocomplete: an invalid token fails, a missing one on a field about the person needs review, notes and search are left alone", () => {
    const x = rule(run("autocomplete"), "autocomplete");
    expect(x.status).toBe("fail");
    expect(x.items.map((i) => [i.selector, i.severity])).toEqual([
      ["input#e", "needs_review"],
      ["input#t", "fail"],
      ["input#c", "needs_review"],
    ]);
    expect(notes(x)[2]).toContain('label "Card number"');
  });

  it("referenced ids: a missing target and a shared id fail; an orphan duplicate is not reported", () => {
    const x = rule(run("referenced_ids"), "referenced_ids");
    expect(x.status).toBe("fail");
    expect(notes(x)).toEqual(['for points at "missing", which no element has', 'aria-describedby points at "help", which 2 elements share']);
  });

  it("viewport: user-scalable=no fails", () => {
    const x = rule(run("viewport_zoom"), "viewport_zoom");
    expect(x.status).toBe("fail");
    expect(notes(x)[0]).toContain("user-scalable=no");
  });

  it("tables: only the data table without headers fails; layout, one-row, th and ARIA headers pass", () => {
    const x = rule(run("table_headers"), "table_headers");
    expect(x.status).toBe("fail");
    expect(x.items.map((i) => i.selector)).toEqual(["main > table:nth-of-type(1)"]);
  });

  it("bypass: no skip link, landmark or heading fails; landmark layout is advice", () => {
    const x = rule(run("bypass"), "bypass");
    expect(x.status).toBe("fail");
    expect(notes(x)[0]).toBe("no skip link, no main landmark and no headings");
    const y = rule(run("landmarks"), "bypass");
    expect(y.status).toBe("advice");
    expect(notes(y)).toEqual(["a second main landmark (2 in total)", "2 navigation regions, this one has no name", "2 navigation regions, this one has no name"]);
  });

  it("frames: an untitled iframe fails, title and aria-label pass", () => {
    const x = rule(run("frame_title"), "frame_title");
    expect(x.status).toBe("fail");
    expect(x.items.map((i) => i.selector)).toEqual(["main > iframe:nth-of-type(1)"]);
  });

  it("aria: unknown role, unknown attribute, missing required state and hidden focusable content fail", () => {
    const x = rule(run("aria_valid"), "aria_valid");
    expect(x.status).toBe("fail");
    expect(notes(x)).toEqual([
      'role="banana" is not a WAI-ARIA role',
      "aria-fancy is not a WAI-ARIA attribute",
      'role="checkbox" needs aria-checked',
      "hidden from assistive technology but contains a focusable a",
    ]);
  });

  it("timing: refresh, marquee and blink fail; positive tabindex and shared access keys are advice", () => {
    const x = rule(run("timing"), "timing");
    expect(x.status).toBe("fail");
    expect(x.count).toBe(7);
    expect(x.items.filter((i) => i.severity === "advice")).toHaveLength(4);
    expect(x.items.some((i) => i.snippet.includes('tabindex="0"'))).toBe(false);
  });

  it("password: autocomplete off and an onpaste handler need review; a current or new password token passes", () => {
    const x = rule(run("password_paste"), "password_paste");
    expect(x.status).toBe("needs_review");
    expect(x.items.every((i) => i.selector === "input#p")).toBe(true);
    expect(x.count).toBe(2);
  });
});

describe("accessibility tree preview", () => {
  it("lists landmarks, headings, images and controls as role and name, Playwright style", () => {
    const r = run("clean");
    const lines = treeLines(r.tree);
    // The whole tree is the failure message, so a missing line is easy to see.
    const tree = `tree:\n${lines.join("\n")}`;
    expect(lines[0], tree).toBe('- link "Skip to main content"');
    for (const expected of [
      "- banner",
      '  - navigation "Primary"',
      '    - link "Home"',
      '  - navigation "Footer"',
      '  - heading level 1 "A clean page"',
      '  - searchbox "Search"',
      '  - checkbox "Remember me"',
      '  - button "Close"',
    ]) {
      expect(lines, tree).toContain(expected);
    }
    expect(lines.some((l) => l.includes("decoration")), tree).toBe(false);
    expect(r.tree.kind).toBe("approximate");
  });

  it("counts controls without a name", () => {
    const r = run("link_name");
    expect(r.tree.interactiveCount).toBe(6);
    expect(r.tree.unnamedCount).toBe(3);
  });

  it("summarises a page for a site run with counts and rule ids only", () => {
    const s = summarizeA11y(run("image_alt"));
    expect(s.fail).toBe(1);
    expect(s.failing).toEqual([{ id: "image_alt", count: 5 }]);
    expect(JSON.stringify(s)).not.toContain("<img");
  });
});
