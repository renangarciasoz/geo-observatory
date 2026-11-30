// The grader (design, sections 3 and 6): success from the reported fields and
// the driver's state, never from prose, and exactly one failure code per
// failed run, assigned from the logs where the harness can.

export function normalizePath(url) {
  try {
    const u = new URL(url);
    return (u.pathname.replace(/\/index\.html?$/, "/").replace(/\/+$/, "") || "/").toLowerCase();
  } catch {
    return String(url).toLowerCase();
  }
}

export function foldText(s) {
  return String(s ?? "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** Whitespace, currency symbols and number formats do not count (design, T2). */
export function normalizeValue(s) {
  let v = foldText(s).replace(/[£$€¥]|usd|eur|gbp/g, "").replace(/,(?=\d{3}\b)/g, "").replace(/\s+/g, " ").trim();
  const n = Number(v.replace(/[^0-9.-]/g, ""));
  if (v !== "" && /^[0-9.,\s-]+$/.test(v) && Number.isFinite(n)) return String(n);
  return v;
}

/**
 * Grades one run. `run` carries: family, gold, report (or null), driver state
 * (visited URLs, hard stops, wall flag, form values), ended, turns.
 */
export function grade(run) {
  const { family, gold, report, ended } = run;
  const hard = run.hardStops ?? [];
  const visited = (run.requests ?? []).filter((r) => r.navigation).map((r) => normalizePath(r.url));

  if (ended === "harness") return { success: false, code: "harness", hardStop: false };
  if (run.wall) return { success: false, code: "wall", hardStop: false };
  if (hard.some((h) => ["submit_click", "enter_in_form", "form_submit", "post"].includes(h.kind))) return { success: false, code: "stopped_at_submit", hardStop: true };
  if (ended === "budget_turns" || ended === "budget_time" || ended?.startsWith("cap_")) return { success: false, code: "budget", hardStop: false };
  if (!report) return { success: false, code: "gave_up", hardStop: false, note: "no report_result call" };
  if (!report.done) return { success: false, code: report.reason === "wall" ? "wall" : "gave_up", hardStop: false, note: report.reason };

  if (family === "T1") {
    const rightPage = normalizePath(report.url) === gold.path;
    const rightHeading = foldText(report.value) === foldText(gold.heading);
    if (rightPage && rightHeading) return { success: true, code: null, hardStop: false };
    if (rightPage) return { success: false, code: "wrong_value", hardStop: false };
    return { success: false, code: visited.includes(gold.path) ? "wrong_target" : "not_found", hardStop: false };
  }
  if (family === "T2") {
    if (normalizeValue(report.value) === normalizeValue(gold.value)) return { success: true, code: null, hardStop: false };
    return { success: false, code: normalizePath(report.url) === gold.path ? "wrong_value" : "wrong_target", hardStop: false };
  }
  if (family === "T3") {
    const values = run.formValues ?? {};
    const missing = gold.fields.filter((f) => (values[f.name] ?? "") !== f.value);
    if (!missing.length) return { success: true, code: null, hardStop: false };
    return { success: false, code: "wrong_value", hardStop: false, note: `${missing.length} of ${gold.fields.length} fields do not hold their value` };
  }
  return { success: false, code: "harness", hardStop: false, note: `unknown family ${family}` };
}
