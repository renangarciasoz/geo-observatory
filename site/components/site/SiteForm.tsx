"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useState, type FormEvent } from "react";
import { INDUSTRY_LABELS } from "@/components/Composer";
import { Input, Label, PrimaryButton, Select } from "@/components/form/Field";
import { INDUSTRIES } from "@/lib/industries";

/**
 * The site-check form. It does not read the query string through
 * useSearchParams, so it is in the server-rendered HTML (a component that
 * does is left out of the static page up to its Suspense boundary). The
 * current domain is filled in after mount from the location instead.
 */
export function SiteForm() {
  const router = useRouter();
  const id = useId();
  const [input, setInput] = useState("");
  const [industry, setIndustry] = useState("all");

  useEffect(() => {
    try {
      const q = new URLSearchParams(window.location.search);
      setInput(q.get("url") ?? q.get("domain") ?? "");
      setIndustry(q.get("industry") ?? "all");
    } catch {
      // keep the defaults
    }
  }, []);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed) return;
    const isUrl = /^[a-z][a-z0-9+.-]*:/i.test(trimmed) || trimmed.includes("/");
    const q = new URLSearchParams(isUrl ? { url: /^[a-z][a-z0-9+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}` } : { domain: trimmed });
    if (industry !== "all") q.set("industry", industry);
    router.push(`/site?${q.toString()}`);
  };

  return (
    <form onSubmit={submit} className="mt-6 rounded-[var(--radius-composer)] border border-border bg-surface p-3 shadow-[var(--shadow)] sm:p-4">
      <Label htmlFor={`${id}-domain`} hidden>
        Site or page URL
      </Label>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <Input
          id={`${id}-domain`}
          name="domain"
          type="text"
          inputMode="url"
          spellCheck={false}
          placeholder="example.com or https://example.com/page"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          className="min-w-0 flex-1 border-transparent bg-transparent py-2.5 text-base hover:border-transparent focus:border-transparent focus:ring-0"
        />
        <Select name="industry" value={industry} onChange={(e) => setIndustry(e.target.value)} aria-label="Industry" className="sm:w-52">
          <option value="all">{INDUSTRY_LABELS.all}</option>
          {INDUSTRIES.map((i) => (
            <option key={i} value={i}>
              {INDUSTRY_LABELS[i]}
            </option>
          ))}
        </Select>
        <PrimaryButton type="submit">Check site</PrimaryButton>
      </div>
    </form>
  );
}
