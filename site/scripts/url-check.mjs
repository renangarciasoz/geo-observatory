// Fetches every URL the site ever published (lib/legacyUrls.ts) against a
// running site and fails if one does not answer as recorded: 200, or a
// permanent redirect to the recorded target. Never a 404 (ADR 0026,
// docs/search-console.md). Against production it also checks that the bare
// domain redirects to www. Needs a running site:
//   npm run build && npm start   (another terminal)
//   npm run check:urls           [BASE_URL=http://localhost:3000]
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const BASE = (process.env.BASE_URL ?? "http://localhost:3000").replace(/\/$/, "");
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// The list is TypeScript; read the entries without a compile step.
const source = readFileSync(path.join(root, "lib", "legacyUrls.ts"), "utf8");
const entries = [];
for (const m of source.matchAll(/\{ path: "([^"]+)", status: (200|308)(?:, to: "([^"]+)")?/g)) entries.push({ path: m[1], status: Number(m[2]), to: m[3] });
for (const slug of ["platforms", "seo", "length", "formats", "page-types"]) entries.push({ path: `/${slug}`, status: 308, to: `/posts/${slug}` });

let failures = 0;
const fail = (p, msg) => {
  failures += 1;
  console.log(`FAIL ${p}: ${msg}`);
};

for (const e of entries) {
  let res;
  try {
    res = await fetch(`${BASE}${e.path}`, { redirect: "manual", headers: { "user-agent": "geo-observatory-url-check" } });
  } catch (err) {
    fail(e.path, `fetch error ${err.message}`);
    continue;
  }
  if (e.status === 200) {
    if (res.status !== 200) fail(e.path, `expected 200, got ${res.status}`);
  } else {
    if (![301, 308].includes(res.status)) fail(e.path, `expected a permanent redirect, got ${res.status}`);
    const location = res.headers.get("location") ?? "";
    const target = location.startsWith("http") ? new URL(location).pathname : location;
    if (target !== e.to) fail(e.path, `redirects to ${location}, expected ${e.to}`);
  }
  if (res.status === 404 || res.status >= 500) fail(e.path, `answered ${res.status}`);
  console.log(`${res.status === 200 || [301, 308].includes(res.status) ? "ok   " : "     "}${e.path}`.padEnd(60), res.status);
}

// Host level: the bare domain must redirect to the served host (docs/seo-geo.md).
const base = new URL(BASE);
if (base.hostname.startsWith("www.")) {
  const bare = `${base.protocol}//${base.hostname.slice(4)}/`;
  try {
    const res = await fetch(bare, { redirect: "manual" });
    const location = res.headers.get("location") ?? "";
    if (![301, 307, 308].includes(res.status) || !location.startsWith(`${base.protocol}//${base.hostname}`)) fail(bare, `expected a redirect to ${base.hostname}, got ${res.status} ${location}`);
    else console.log(`ok   ${bare}`.padEnd(60), `${res.status} -> ${location}`);
  } catch (err) {
    fail(bare, `fetch error ${err.message}`);
  }
}

console.log(failures ? `${failures} failure(s)` : `all ${entries.length} published URLs answer`);
process.exit(failures ? 1 : 0);
