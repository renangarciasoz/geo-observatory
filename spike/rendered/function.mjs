// Variant A: a Vercel-style function handler with the slim Chromium
// (@sparticuz/chromium through playwright-core). The same policy, rate limit
// and cap as the service; the handler shape is what app/api/render/route.ts
// would wrap. Memory: the chromium package recommends 1,600 MB or more, so
// the function would run at the plan's maximum (Hobby 2 GB, Pro up to 4 GB).
import { launchSlim, rateLimited, renderedCheck } from "./lib.mjs";

export async function handler(request) {
  const key = (request.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
  const rl = rateLimited(key);
  if (rl.limited) return Response.json({ ok: false, error: "rate_limited" }, { status: 429, headers: { "retry-after": String(rl.retryAfterSeconds), "cache-control": "no-store" } });
  let url = "";
  try {
    url = String((await request.json()).url ?? "");
  } catch {
    return Response.json({ ok: false, error: "invalid_body" }, { status: 400 });
  }
  try {
    const result = await renderedCheck(url, launchSlim);
    return Response.json(result, { status: result.status, headers: { "cache-control": "no-store" } });
  } catch (err) {
    // The error's name and message are returned, never the page: a 422 with no browser started must be visible as such.
    return Response.json({ ok: false, error: /stopped after/.test(err.message) ? "time_cap" : "render_failed", name: err.name, message: String(err.message).slice(0, 500) }, { status: 422, headers: { "cache-control": "no-store" } });
  }
}
