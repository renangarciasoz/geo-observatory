"use client";

import { useRouter } from "next/navigation";
import { useId, useState, type FormEvent } from "react";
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

const inputClass =
  "w-full rounded-xl border border-border bg-bg px-3 py-2 text-sm outline-none placeholder:text-muted focus-visible:border-accent";

export function Composer({ initialUrl = "", initialQuestion = "", initialIndustry = "all", expanded = false, allowDraft = false, autoFocus = false }: Props) {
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
    markPending(checkKey(candidate, question, industry));
    router.push(buildCheckHref(candidate, question, industry));
  };

  return (
    <form onSubmit={submit} className="w-full" aria-describedby={error ? `${id}-error` : undefined}>
      {allowDraft && (
        <div role="tablist" aria-label="What to check" className="mb-3 flex gap-1 rounded-full border border-border bg-surface-2 p-1 w-fit">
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
          <>
            <label htmlFor={`${id}-url`} className="sr-only">
              Page URL
            </label>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <input
                id={`${id}-url`}
                name="url"
                type="text"
                inputMode="url"
                autoComplete="url"
                spellCheck={false}
                placeholder="Paste a URL, like https://example.com/guide"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                className="min-w-0 flex-1 rounded-xl bg-transparent px-3 py-2.5 text-base outline-none placeholder:text-muted"
                autoFocus={autoFocus}
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center rounded-xl bg-accent px-5 py-2.5 text-sm font-medium text-on-accent transition-opacity hover:opacity-90"
              >
                Check
              </button>
            </div>
          </>
        ) : (
          <div className="space-y-2">
            <label htmlFor={`${id}-draft`} className="block px-1 text-xs text-muted">
              Paste the page text or HTML. It is measured in memory and not stored.
            </label>
            <textarea
              id={`${id}-draft`}
              name="draft"
              rows={8}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={"# A heading\n\nA paragraph. Blank lines separate paragraphs, lines starting with # become headings, lines starting with - become list items. Or paste HTML."}
              className="w-full resize-y rounded-xl bg-transparent px-3 py-2 font-mono text-sm outline-none placeholder:text-muted"
            />
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <input
                id={`${id}-title`}
                name="title"
                type="text"
                maxLength={300}
                placeholder="Title (optional, used for title match)"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className={`${inputClass} flex-1`}
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center rounded-xl bg-accent px-5 py-2.5 text-sm font-medium text-on-accent transition-opacity hover:opacity-90"
              >
                Check draft
              </button>
            </div>
          </div>
        )}

        <div className="mt-2 px-3">
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls={`${id}-options`}
            className="text-sm text-muted hover:text-text"
          >
            {open ? "Hide options" : "+ Add the question this page should answer, or your industry"}
          </button>
        </div>

        <div id={`${id}-options`} hidden={!open} className="mt-3 grid gap-3 border-t border-border px-3 pt-3 sm:grid-cols-[1fr_auto]">
          <div>
            <label htmlFor={`${id}-q`} className="mb-1 block text-xs text-muted">
              What question should this page answer? (optional)
            </label>
            <input
              id={`${id}-q`}
              name="q"
              type="text"
              maxLength={300}
              placeholder="e.g. How do I choose a running shoe?"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor={`${id}-industry`} className="mb-1 block text-xs text-muted">
              Industry (optional)
            </label>
            <select id={`${id}-industry`} name="industry" value={industry} onChange={(e) => setIndustry(e.target.value)} className={inputClass}>
              <option value="all">{INDUSTRY_LABELS.all}</option>
              {INDUSTRIES.map((i) => (
                <option key={i} value={i}>
                  {INDUSTRY_LABELS[i]}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className="mt-2 px-3 text-sm text-warn">
          {error}
        </p>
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
