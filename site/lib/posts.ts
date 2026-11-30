/**
 * Posts live in content/posts/*.mdx with frontmatter (ADR 0020). This module
 * reads them at build time: metadata for lists, the body for the post page,
 * and the h2 headings for the table of contents. Server only.
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import matter from "gray-matter";

export interface Source {
  title: string;
  url: string;
  accessed: string;
}

/**
 * A finding answers a question with numbers from the dataset. An explainer
 * explains how something works (how agents read pages, WebMCP) with sourced
 * outside claims and no dataset numbers; it is labelled so everywhere and is
 * not held to the length band (docs/seo-geo.md).
 */
export type PostKind = "finding" | "explainer";

export interface PostMeta {
  slug: string;
  kind: PostKind;
  title: string;
  question: string;
  takeaway: string;
  tags: string[];
  /** Platforms the post is mostly about; "all" when it covers the three. */
  platforms: string[];
  /** First publication, YYYY-MM-DD. Falls back to `updated` for older frontmatter. */
  published: string;
  updated: string;
  /** data/public files the post reads. */
  data: string[];
  sources: Source[];
  /** Order on the home page and the index; lower first. */
  order: number;
  readingTime: string;
  words: number;
}

export interface Post extends PostMeta {
  body: string;
  toc: { id: string; label: string }[];
}

const DIR = path.join(process.cwd(), "content", "posts");

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-");
}

function readingTime(body: string): { readingTime: string; words: number } {
  const words = body.replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length;
  return { readingTime: `${Math.max(1, Math.round(words / 200))} min read`, words };
}

function toc(body: string): { id: string; label: string }[] {
  return body
    .split("\n")
    .filter((line) => line.startsWith("## "))
    .map((line) => line.slice(3).trim())
    .map((label) => ({ id: slugify(label), label }));
}

/**
 * YAML turns an unquoted `2026-11-28` into a Date object, which React refuses
 * to render. Dates become `YYYY-MM-DD` strings; anything else is stringified.
 */
function dateString(value: unknown): string {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return value == null ? "" : String(value);
}

function parse(file: string): Post {
  const raw = readFileSync(path.join(DIR, file), "utf8");
  const { data, content } = matter(raw);
  const slug = file.replace(/\.mdx$/, "");
  const rt = readingTime(content);
  const sources: Source[] = Array.isArray(data.sources)
    ? (data.sources as Array<Record<string, unknown>>).map((s) => ({ title: String(s.title ?? ""), url: String(s.url ?? ""), accessed: dateString(s.accessed) }))
    : [];
  return {
    slug,
    kind: data.kind === "explainer" ? "explainer" : "finding",
    title: String(data.title ?? slug),
    question: String(data.question ?? ""),
    takeaway: String(data.takeaway ?? ""),
    tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
    platforms: Array.isArray(data.platforms) ? data.platforms.map(String) : ["all"],
    published: dateString(data.published) || dateString(data.updated),
    updated: dateString(data.updated),
    data: Array.isArray(data.data) ? data.data.map(String) : [],
    sources,
    order: Number(data.order ?? 999),
    ...rt,
    body: content,
    toc: toc(content),
  };
}

export function getAllPosts(): Post[] {
  return readdirSync(DIR)
    .filter((f) => f.endsWith(".mdx"))
    .map(parse)
    .sort((a, b) => a.order - b.order);
}

export function getPost(slug: string): Post | null {
  try {
    return parse(`${slug}.mdx`);
  } catch {
    return null;
  }
}

/** Metadata only, for lists and client components. */
export function toMeta(post: Post): PostMeta {
  const { slug, kind, title, question, takeaway, tags, platforms, published, updated, data, sources, order, readingTime, words } = post;
  return { slug, kind, title, question, takeaway, tags, platforms, published, updated, data, sources, order, readingTime, words };
}

export function allTags(posts: PostMeta[]): string[] {
  return Array.from(new Set(posts.flatMap((p) => p.tags))).sort();
}
