"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Card, CardBody, CardEyebrow, CardTitle } from "@/components/cards";
import type { SiteRun } from "@/lib/checkTypes";
import { loadSiteRun, siteKey, siteLine } from "@/lib/siteStore";

/**
 * On a single page result: the way back to the site run saved in this browser
 * (most visitors arrive here from one), or the offer to start one. The links
 * carry rel="nofollow": a run URL is a result, not a page of ours (ADR 0026).
 */
export function SiteTeaser({ url, industry }: { url: string; industry: string }) {
  const [saved, setSaved] = useState<SiteRun | null | "none">(null);
  const host = url ? siteKey(url) : "";

  useEffect(() => {
    if (!host) return;
    setSaved(loadSiteRun(host) ?? "none");
  }, [host]);

  if (!host || saved === null) return null;
  const q = new URLSearchParams({ domain: host });
  if (industry !== "all") q.set("industry", industry);

  if (saved === "none") {
    return (
      <Card tone="soft" padding="tight">
        <CardEyebrow>The rest of {host}</CardEyebrow>
        <CardBody>Check every page of the site, from the sitemap and by following links, three at a time in your browser.</CardBody>
        <Link href={`/site?${q.toString()}`} rel="nofollow" className="mt-3 inline-flex w-fit items-center rounded-full bg-accent px-4 py-1.5 text-sm font-medium text-on-accent hover:opacity-90">
          Check the whole site &rarr;
        </Link>
      </Card>
    );
  }

  return (
    <Card tone="soft" padding="tight">
      <CardEyebrow>Site run for {host}</CardEyebrow>
      <CardTitle as="p">{saved.pages.length.toLocaleString("en-US")} pages checked</CardTitle>
      <CardBody>{siteLine(saved)}</CardBody>
      <Link href={`/site?${q.toString()}`} rel="nofollow" className="mt-3 inline-flex w-fit items-center rounded-full border border-border px-4 py-1.5 text-sm hover:border-accent hover:text-accent">
        Back to the site overview &rarr;
      </Link>
    </Card>
  );
}
