import { beforeEach, describe, expect, it } from "vitest";
import { clearHistory, historyKey, loadHistory, MAX_PER_URL, saveSnapshot, STORAGE_KEY, type Snapshot } from "@/lib/history";

class MemoryStorage {
  private map = new Map<string, string>();
  getItem(key: string) {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.map.set(key, value);
  }
  removeItem(key: string) {
    this.map.delete(key);
  }
}

function snap(url: string, words: number): Snapshot {
  return {
    url,
    checkedAt: new Date(2026, 0, 1, 0, 0, words).toISOString(),
    metrics: { word_count: words, n_formats: 2 },
    formats: { numbers: true, definition: false, howto: false, comparison: false, qa_format: false },
  };
}

describe("history", () => {
  beforeEach(() => {
    (globalThis as { localStorage?: unknown }).localStorage = new MemoryStorage();
  });

  it("keys by URL without the fragment", () => {
    expect(historyKey("https://example.com/a#top")).toBe("https://example.com/a");
  });

  it("appends snapshots per URL and keeps other URLs apart", () => {
    saveSnapshot(snap("https://example.com/a", 100));
    saveSnapshot(snap("https://example.com/a", 200));
    saveSnapshot(snap("https://example.com/b", 50));
    expect(loadHistory("https://example.com/a").map((s) => s.metrics.word_count)).toEqual([100, 200]);
    expect(loadHistory("https://example.com/b")).toHaveLength(1);
  });

  it("keeps at most the last entries per URL", () => {
    for (let i = 0; i < MAX_PER_URL + 5; i += 1) saveSnapshot(snap("https://example.com/a", i));
    const list = loadHistory("https://example.com/a");
    expect(list).toHaveLength(MAX_PER_URL);
    expect(list[0].metrics.word_count).toBe(5);
  });

  it("clears one URL or everything", () => {
    saveSnapshot(snap("https://example.com/a", 1));
    saveSnapshot(snap("https://example.com/b", 1));
    clearHistory("https://example.com/a");
    expect(loadHistory("https://example.com/a")).toEqual([]);
    expect(loadHistory("https://example.com/b")).toHaveLength(1);
    clearHistory();
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it("never stores page content, only numbers and flags", () => {
    saveSnapshot(snap("https://example.com/a", 1));
    const raw = localStorage.getItem(STORAGE_KEY) ?? "";
    const parsed = JSON.parse(raw) as Record<string, Snapshot[]>;
    const keys = Object.keys(parsed["https://example.com/a"][0]);
    expect(keys.sort()).toEqual(["checkedAt", "formats", "metrics", "url"]);
    expect(raw).not.toMatch(/html|<p>|text/i);
  });

  it("survives a broken or missing storage", () => {
    (globalThis as { localStorage?: unknown }).localStorage = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
      removeItem: () => undefined,
    };
    expect(() => saveSnapshot(snap("https://example.com/a", 1))).not.toThrow();
    expect(loadHistory("https://example.com/a")).toEqual([]);
  });
});
