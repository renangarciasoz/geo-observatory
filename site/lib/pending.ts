/**
 * Marks that a results page load was started by the visitor (composer submit
 * or the Re-check button), as opposed to a reload, back navigation or a
 * shared link. Only started checks are recorded in the history (ADR 0013).
 * sessionStorage, browser only, wrapped in try/catch.
 */
const KEY = "geo-observatory:pending-check";

export function markPending(checkKey: string): void {
  try {
    sessionStorage.setItem(KEY, checkKey);
  } catch {
    // No session storage: every load then counts as a check, which is the safe default.
  }
}

/** True once per marked check. Clears the mark. */
export function consumePending(checkKey: string): boolean {
  try {
    const pending = sessionStorage.getItem(KEY);
    if (pending !== checkKey) return false;
    sessionStorage.removeItem(KEY);
    return true;
  } catch {
    return true;
  }
}

/** The key the results page files a URL check under. Composer and results page must agree. */
export function checkKey(url: string, question: string, industry: string): string {
  return new URLSearchParams({ url, question: question.trim(), industry: industry || "all" }).toString();
}
