"use client";

import { useEffect, useState } from "react";
import { PostCard } from "@/components/cards";
import { FindingSpot } from "@/components/illustrations";
import { PLATFORMS } from "@/lib/findings";
import type { PostMeta } from "@/lib/posts";

const PLATFORM_FILTERS = [
  { key: "all", label: "All platforms" },
  ...Object.entries(PLATFORMS).map(([key, p]) => ({ key, label: p.label })),
];

interface Filters {
  tag: string;
  platform: string;
}

const NONE: Filters = { tag: "", platform: "all" };

/** Reads filters from a query string or a fragment ("tag=x&platform=y"). */
export function parseFilters(source: string): Filters {
  const p = new URLSearchParams(source.replace(/^[?#]/, ""));
  return { tag: p.get("tag") ?? "", platform: p.get("platform") ?? "all" };
}

/** The fragment that encodes a filter state; empty when nothing is filtered. */
export function filterHash(f: Filters): string {
  const p = new URLSearchParams();
  if (f.tag) p.set("tag", f.tag);
  if (f.platform && f.platform !== "all") p.set("platform", f.platform);
  const s = p.toString();
  return s ? `#${s}` : "";
}

/**
 * Filters by tag and platform live in the URL fragment (/posts#tag=length),
 * so a filtered view can still be linked and the back button still works,
 * but no filter creates a crawlable URL: search engines drop the fragment, so
 * every link lands on /posts itself (ADR 0026). The old query form
 * (/posts?tag=length) is read once on load and rewritten to the fragment, so
 * links published before the change keep working.
 */
export function PostsIndex({ posts, tags }: { posts: PostMeta[]; tags: string[] }) {
  const [filters, setFilters] = useState<Filters>(NONE);

  useEffect(() => {
    const fromHash = parseFilters(window.location.hash);
    const fromQuery = parseFilters(window.location.search);
    const initial = fromHash.tag || fromHash.platform !== "all" ? fromHash : fromQuery;
    setFilters(initial);
    if (window.location.search) window.history.replaceState(null, "", `/posts${filterHash(initial)}`);
    const onHash = () => setFilters(parseFilters(window.location.hash));
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const set = (key: keyof Filters, value: string) => {
    const next = { ...filters, [key]: key === "platform" && !value ? "all" : value };
    setFilters(next);
    window.history.replaceState(null, "", `/posts${filterHash(next)}`);
  };

  const { tag, platform } = filters;
  const shown = posts.filter((p) => (!tag || p.tags.includes(tag)) && (platform === "all" || p.platforms.includes("all") || p.platforms.includes(platform)));

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter by platform">
        {PLATFORM_FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => set("platform", f.key)}
            aria-pressed={platform === f.key}
            className={`rounded-full border px-3 py-1 text-sm transition-colors ${platform === f.key ? "border-accent bg-accent-soft text-text" : "border-border bg-surface text-muted hover:text-text"}`}
          >
            {f.label}
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by tag">
        <button type="button" onClick={() => set("tag", "")} aria-pressed={!tag} className={`rounded-full border px-2.5 py-0.5 text-xs ${!tag ? "border-accent text-text" : "border-border text-muted hover:text-text"}`}>
          all tags
        </button>
        {tags.map((t) => (
          <button key={t} type="button" onClick={() => set("tag", t)} aria-pressed={tag === t} className={`rounded-full border px-2.5 py-0.5 text-xs ${tag === t ? "border-accent text-text" : "border-border text-muted hover:text-text"}`}>
            {t}
          </button>
        ))}
      </div>
      <p className="mt-4 text-sm text-muted">
        {shown.length} of {posts.length} posts
      </p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((p) => (
          <PostCard key={p.slug} href={`/posts/${p.slug}`} title={p.title} takeaway={p.takeaway} tags={p.tags} readingTime={p.readingTime} art={<FindingSpot slug={p.slug} />} eyebrow={p.question} kind={p.kind} />
        ))}
      </div>
    </div>
  );
}
