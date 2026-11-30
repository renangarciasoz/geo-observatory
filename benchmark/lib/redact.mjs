// Key redaction (design, section 5, "API keys"). The same patterns as
// site/tests/secrets.test.ts: anything the harness writes passes through here.
const PATTERNS = [
  /sk-ant-[A-Za-z0-9_-]{20,}/g,
  /sk-(?:proj|svcacct)-[A-Za-z0-9_-]{20,}/g,
  /\bsk-[A-Za-z0-9]{40,}\b/g,
  /\bAIza[0-9A-Za-z_-]{35}\b/g,
  /\bgh[pousr]_[A-Za-z0-9]{36,}\b/g,
  /\bAKIA[0-9A-Z]{16}\b/g,
];

export function redact(text) {
  let out = String(text);
  for (const re of PATTERNS) out = out.replace(re, "[redacted key]");
  // Whatever is in the key variables right now, by value, in case a pattern misses.
  for (const name of ["ANTHROPIC_API_KEY", "OPENAI_API_KEY", "GOOGLE_API_KEY"]) {
    const v = process.env[name];
    if (v && v.length >= 12) out = out.split(v).join("[redacted key]");
  }
  return out;
}

export function hasKey(text) {
  return PATTERNS.some((re) => new RegExp(re.source).test(String(text)));
}

/** Redacts every string inside a JSON-like value. */
export function redactDeep(value) {
  if (typeof value === "string") return redact(value);
  if (Array.isArray(value)) return value.map(redactDeep);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, redactDeep(v)]));
  return value;
}
