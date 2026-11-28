/**
 * Check history, kept only in the visitor's browser (ADR 0013).
 * localStorage, wrapped in try/catch, at most MAX_PER_URL snapshots per URL.
 * A snapshot holds metrics, format flags and the ids of blockers found,
 * never page content.
 */
import type { FormatKey } from "./features";
import type { CheckResult } from "./checkTypes";

export const STORAGE_KEY = "geo-observatory:history:v1";
export const MAX_PER_URL = 20;

export type SnapshotMetricKey =
  | "word_count"
  | "headings_per_1k"
  | "paragraph_count"
  | "avg_para_words"
  | "list_count"
  | "table_count"
  | "image_count"
  | "link_count"
  | "n_formats"
  | "title_question_match";

export interface Snapshot {
  url: string;
  checkedAt: string;
  metrics: Partial<Record<SnapshotMetricKey, number>>;
  formats: Record<FormatKey, boolean>;
  /** Ids of the blocker rules that fired. Older snapshots may lack it. */
  blockers?: string[];
}

type Store = Record<string, Snapshot[]>;

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function storage(): StorageLike | null {
  try {
    if (typeof localStorage === "undefined") return null;
    return localStorage;
  } catch {
    return null;
  }
}

function read(): Store {
  try {
    const raw = storage()?.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === "object" ? (parsed as Store) : {};
  } catch {
    return {};
  }
}

function write(store: Store): void {
  try {
    storage()?.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Quota or private mode. History is a convenience; the check still works.
  }
}

/** The key a check is filed under: the URL as typed, without a fragment. */
export function historyKey(url: string): string {
  try {
    const u = new URL(url);
    u.hash = "";
    return u.toString();
  } catch {
    return url;
  }
}

export function snapshotFrom(result: CheckResult): Snapshot {
  const f = result.features;
  const d = result.derived;
  return {
    url: historyKey(result.input.url),
    checkedAt: result.checkedAt || new Date().toISOString(),
    metrics: {
      word_count: f.word_count,
      headings_per_1k: d.headings_per_1k ?? undefined,
      paragraph_count: f.paragraph_count,
      avg_para_words: f.avg_para_words,
      list_count: f.list_count,
      table_count: f.table_count,
      image_count: f.image_count,
      link_count: f.link_count,
      n_formats: d.n_formats,
      title_question_match: f.title_question_match,
    },
    formats: {
      numbers: f.has_numbers,
      definition: f.has_definition,
      howto: f.has_howto,
      comparison: f.has_comparison,
      qa_format: f.has_qa_format,
    },
    blockers: result.issues.filter((i) => i.found).map((i) => i.id),
  };
}

export function loadHistory(url: string): Snapshot[] {
  const list = read()[historyKey(url)];
  return Array.isArray(list) ? list : [];
}

/** Appends a snapshot and returns the updated list, oldest first. */
export function saveSnapshot(snapshot: Snapshot): Snapshot[] {
  const store = read();
  const key = historyKey(snapshot.url);
  const list = [...(store[key] ?? []), snapshot].slice(-MAX_PER_URL);
  store[key] = list;
  write(store);
  return list;
}

export function clearHistory(url?: string): void {
  if (!url) {
    try {
      storage()?.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    return;
  }
  const store = read();
  delete store[historyKey(url)];
  write(store);
}
