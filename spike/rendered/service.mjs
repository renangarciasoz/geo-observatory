// Variant B: a small browser service. One HTTP endpoint, POST /render
// { url }, with the rate limit, the concurrency cap, the time cap and the
// request policy from lib.mjs, Playwright's full Chromium in the container
// (Dockerfile) or on this machine. Nothing is logged but timings and status.
//   node service.mjs                      (port 8787; LAUNCH=slim uses @sparticuz/chromium)
import { createServer } from "node:http";
import { launchFull, launchSlim, MAX_CONCURRENT, rateLimited, renderedCheck } from "./lib.mjs";

const port = Number(process.env.PORT ?? 8787);
const launch = process.env.LAUNCH === "slim" ? launchSlim : launchFull;
const token = process.env.RENDER_TOKEN ?? "";
let inFlight = 0;

const json = (res, status, body, headers = {}) => {
  res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store", ...headers });
  res.end(JSON.stringify(body));
};

const server = createServer(async (req, res) => {
  if (req.method === "GET" && req.url === "/healthz") return json(res, 200, { ok: true, inFlight, launcher: process.env.LAUNCH === "slim" ? "@sparticuz/chromium" : "Playwright's full Chromium" });
  if (req.method !== "POST" || req.url !== "/render") return json(res, 404, { ok: false, error: "not_found" });
  // The site calls this with a shared secret; nobody else does.
  if (token && req.headers.authorization !== `Bearer ${token}`) return json(res, 401, { ok: false, error: "unauthorized" });
  const key = String(req.headers["x-forwarded-for"] ?? req.socket.remoteAddress ?? "").split(",")[0].trim();
  const rl = rateLimited(key);
  if (rl.limited) return json(res, 429, { ok: false, error: "rate_limited" }, { "retry-after": String(rl.retryAfterSeconds) });
  if (inFlight >= MAX_CONCURRENT) return json(res, 429, { ok: false, error: "busy" }, { "retry-after": "10" });
  let body = "";
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 4096) return json(res, 413, { ok: false, error: "too_large" });
  }
  let url = "";
  try {
    url = String(JSON.parse(body || "{}").url ?? "");
  } catch {
    return json(res, 400, { ok: false, error: "invalid_body" });
  }
  inFlight += 1;
  const started = Date.now();
  try {
    const result = await renderedCheck(url, launch);
    console.log(`render ${result.status} ${Date.now() - started}ms`);
    return json(res, result.status, result);
  } catch (err) {
    console.log(`render failed ${Date.now() - started}ms ${err.name}`);
    return json(res, 422, { ok: false, error: /stopped after/.test(err.message) ? "time_cap" : "render_failed", name: err.name, message: String(err.message).slice(0, 500) });
  } finally {
    inFlight -= 1;
  }
});

// The launch check: one browser start and stop before anything listens, so a Chromium that cannot start on this OS is a clear exit, not a stream of 422s.
try {
  const started = Date.now();
  const browser = await launch({ webmcp: true });
  const version = browser.version();
  await browser.close();
  console.log(`launch check ok: ${process.env.LAUNCH === "slim" ? "@sparticuz/chromium" : "Playwright's Chromium"} ${version}, ${Date.now() - started} ms`);
} catch (err) {
  console.error(`launch check FAILED: ${err.name}: ${err.message}`);
  process.exit(1);
}

server.listen(port, "0.0.0.0", () => console.log(`rendered checks on :${port} (${process.env.LAUNCH === "slim" ? "slim" : "full"} Chromium)`));
