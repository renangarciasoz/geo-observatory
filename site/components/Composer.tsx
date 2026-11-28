"use client";

import { useRouter } from "next/navigation";
import { useId, useState, type FormEvent } from "react";
import { INDUSTRIES } from "@/lib/industries";

interface Props {
  initialUrl?: string;
  initialQuestion?: string;
  initialIndustry?: string;
  /** Opens the optional fields on first render. */
  expanded?: boolean;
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

export function buildCheckHref(url: string, question: string, industry: string): string {
  const params = new URLSearchParams();
  params.set("url", url.trim());
  if (question.trim()) params.set("q", question.trim());
  if (industry && industry !== "all") params.set("industry", industry);
  return `/check?${params.toString()}`;
}

export function Composer({ initialUrl = "", initialQuestion = "", initialIndustry = "all", expanded = false }: Props) {
  const router = useRouter();
  const id = useId();
  const [url, setUrl] = useState(initialUrl);
  const [question, setQuestion] = useState(initialQuestion);
  const [industry, setIndustry] = useState(initialIndustry);
  const [open, setOpen] = useState(expanded || Boolean(initialQuestion) || initialIndustry !== "all");
  const [error, setError] = useState("");

  const submit = (event: FormEvent) => {
    event.preventDefault();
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
    router.push(buildCheckHref(candidate, question, industry));
  };

  return (
    <form onSubmit={submit} className="w-full" aria-describedby={error ? `${id}-error` : undefined}>
      <div className="rounded-[var(--radius-composer)] border border-border bg-surface p-3 shadow-[0_1px_2px_rgba(0,0,0,0.04)] sm:p-4">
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
            autoFocus={!initialUrl}
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center rounded-xl bg-text px-5 py-2.5 text-sm font-medium text-bg transition-opacity hover:opacity-90"
          >
            Check
          </button>
        </div>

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
              className="w-full rounded-xl border border-border bg-bg px-3 py-2 text-sm outline-none placeholder:text-muted"
            />
          </div>
          <div>
            <label htmlFor={`${id}-industry`} className="mb-1 block text-xs text-muted">
              Industry (optional)
            </label>
            <select
              id={`${id}-industry`}
              name="industry"
              value={industry}
              onChange={(e) => setIndustry(e.target.value)}
              className="w-full rounded-xl border border-border bg-bg px-3 py-2 text-sm outline-none"
            >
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
      className="inline-flex items-center rounded-full border border-border bg-surface px-4 py-2 text-sm transition-colors hover:border-text"
    >
      {children}
    </button>
  );
}
