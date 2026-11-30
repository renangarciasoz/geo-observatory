"use client";

import { useRouter } from "next/navigation";
import { useId, useState, type FormEvent } from "react";
import { Hint, Input, Label, PrimaryButton, Select, Textarea } from "@/components/form/Field";
import { INDUSTRIES } from "@/lib/industries";
import { checkKey, markPending } from "@/lib/pending";

interface Props {
  initialUrl?: string;
  initialQuestion?: string;
  initialIndustry?: string;
  /** Opens the optional fields on first render. */
  expanded?: boolean;
  /** Show the "Check a draft" tab. */
  allowDraft?: boolean;
  /** Focus the URL field on mount. Only the home page wants this; anywhere else it scrolls the page. */
  autoFocus?: boolean;
  /** "site" sends a URL to the whole-site run (home page); "page" re-checks one page (results page). */
  scope?: "site" | "page";
}

export const INDUSTRY_LABELS: Record<string, string> = {
  all: "Not sure / any",
  commerce: "Commerce",
  finance: "Finance",
  healthcare: "Healthcare",
  local: "Local",
  news: "News",
  technology: "Technology",
};

export const DRAFT_KEY = "geo-observatory:draft";

export function buildCheckHref(url: string, question: string, industry: string): string {
  const params = new URLSearchParams();
  params.set("url", url.trim());
  if (question.trim()) params.set("q", question.trim());
  if (industry && industry !== "all") params.set("industry", industry);
  return `/check?${params.toString()}`;
}

/** A URL typed on the home page checks the whole site, that page first (ADR 0015). */
export function buildSiteHref(url: string, question: string, industry: string): string {
  return buildCheckHref(url, question, industry).replace(/^\/check\?/, "/site?");
}

export function Composer({ initialUrl = "", initialQuestion = "", initialIndustry = "all", expanded = false, allowDraft = false, autoFocus = false, scope = "page" }: Props) {
  const router = useRouter();
  const id = useId();
  const [tab, setTab] = useState<"url" | "draft">("url");
  const [url, setUrl] = useState(initialUrl);
  const [draft, setDraft] = useState("");
  const [title, setTitle] = useState("");
  const [question, setQuestion] = useState(initialQuestion);
  const [industry, setIndustry] = useState(initialIndustry);
  const [open, setOpen] = useState(expanded || Boolean(initialQuestion) || initialIndustry !== "all");
  const [error, setError] = useState("");

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (tab === "draft") {
      if (draft.trim().length < 20) {
        setError("Paste at least a paragraph.");
        return;
      }
      try {
        sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ draft, title, question, industry }));
      } catch {
        setError("Your browser blocked session storage, which the draft check needs for one page load.");
        return;
      }
      setError("");
      router.push("/check?draft=1");
      return;
    }
    const trimmed = url.trim();
    if (!trimmed) {
      setError("Paste a web address first.");
      return;
    }
    const candidate = /^[a-z][a-z0-9+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`;
    let parsed: URL;
    try {
      parsed = new URL(candidate);
    } catch {
      setError("That doesn't look like a web address. Paste a full link like https://example.com/page.");
      return;
    }
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      setError("Only http and https links can be checked.");
      return;
    }
    if (!parsed.hostname.includes(".")) {
      setError("That doesn't look like a public web address.");
      return;
    }
    setError("");
    if (scope === "site") {
      router.push(buildSiteHref(candidate, question, industry));
      return;
    }
    markPending(checkKey(candidate, question, industry));
    router.push(buildCheckHref(candidate, question, industry));
  };

  return (
    <form
      onSubmit={submit}
      className="w-full"
      aria-describedby={error ? `${id}-error` : undefined}
      // The declarative WebMCP tool (a draft, docs/seo-geo.md): the form is the tool, its fields the parameters. The imperative check_url tool stays (components/WebMcpTools.tsx).
      toolname="check_page"
      tooldescription="Check a public web page against what AI answers relied on: blockers, measured features, the readiness score, and accessibility for people and agents. Read-only; nothing is stored. Not a chance of being cited."
    >
      {allowDraft && (
        <div role="tablist" aria-label="What to check" className="mb-3 flex w-fit gap-1 rounded-full border border-border bg-surface-2 p-1">
          {(["url", "draft"] as const).map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
              className={`rounded-full px-4 py-1.5 text-sm transition-colors ${tab === t ? "bg-surface shadow-[var(--shadow)]" : "text-muted hover:text-text"}`}
            >
              {t === "url" ? "Check a URL" : "Check a draft"}
            </button>
          ))}
        </div>
      )}

      <div className="rounded-[var(--radius-composer)] border border-border bg-surface p-3 shadow-[var(--shadow)] sm:p-4">
        {tab === "url" ? (
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <Label htmlFor={`${id}-url`} hidden>
              Page URL
            </Label>
            <Input
              id={`${id}-url`}
              name="url"
              type="text"
              inputMode="url"
              autoComplete="url"
              spellCheck={false}
              toolparamdescription="The public http or https address of the page to check."
              placeholder="Paste a URL, like https://example.com/guide"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              className="min-w-0 flex-1 border-transparent bg-transparent py-2.5 text-base hover:border-transparent focus:border-transparent focus:ring-0"
              autoFocus={autoFocus}
            />
            <PrimaryButton type="submit">{scope === "site" ? "Check the site" : "Check"}</PrimaryButton>
          </div>
        ) : (
          <div className="space-y-2">
            <Label htmlFor={`${id}-draft`}>Text or HTML. Measured in memory, not stored.</Label>
            <Textarea
              id={`${id}-draft`}
              name="draft"
              rows={8}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={"# A heading\n\nA paragraph. Blank lines separate paragraphs, lines starting with # become headings, lines starting with - become list items. Or paste HTML."}
            />
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <Input id={`${id}-title`} name="title" type="text" maxLength={300} placeholder="Title (optional, used for title match)" value={title} onChange={(e) => setTitle(e.target.value)} className="flex-1" />
              <PrimaryButton type="submit">Check draft</PrimaryButton>
            </div>
          </div>
        )}

        <div className="mt-2 px-1">
          <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-controls={`${id}-options`} className="text-sm text-muted hover:text-text">
            {open ? "Hide options" : "+ Question or industry"}
          </button>
        </div>

        <div id={`${id}-options`} hidden={!open} className="mt-3 grid gap-3 border-t border-border px-1 pt-3 sm:grid-cols-[1fr_220px]">
          <div>
            <Label htmlFor={`${id}-q`}>What question should this page answer? (optional)</Label>
            <Input id={`${id}-q`} name="q" type="text" maxLength={300} toolparamdescription="Optional: a question the page should answer, for the title match and the question type." placeholder="e.g. How do I choose a running shoe?" value={question} onChange={(e) => setQuestion(e.target.value)} />
          </div>
          <div>
            <Label htmlFor={`${id}-industry`}>Industry (optional)</Label>
            <Select id={`${id}-industry`} name="industry" toolparamdescription="Optional: the industry to compare with; all industries by default." value={industry} onChange={(e) => setIndustry(e.target.value)}>
              <option value="all">{INDUSTRY_LABELS.all}</option>
              {INDUSTRIES.map((i) => (
                <option key={i} value={i}>
                  {INDUSTRY_LABELS[i]}
                </option>
              ))}
            </Select>
          </div>
        </div>
      </div>
      {error && (
        <Hint id={`${id}-error`} error>
          {error}
        </Hint>
      )}
    </form>
  );
}

/** A chip that focuses the composer instead of navigating. */
export function FocusChip({ children }: { children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={() => {
        const input = document.querySelector<HTMLInputElement>('input[name="url"]');
        input?.focus();
        input?.scrollIntoView({ block: "center", behavior: "smooth" });
      }}
      className="inline-flex items-center rounded-full border border-border bg-surface px-4 py-2 text-sm transition-colors hover:border-accent hover:text-accent"
    >
      {children}
    </button>
  );
}
