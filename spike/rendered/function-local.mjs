// Runs the function handler locally over HTTP so measure.mjs can time it the
// way it times the service. Before listening it launches the browser once
// and exits with the real error if Chromium cannot start on this OS: the slim
// Chromium (@sparticuz/chromium) is a Linux x64 binary built for Lambda and
// Vercel, so on a Mac this runner belongs inside the linux/amd64 container
// (Dockerfile.function). LAUNCH=full uses Playwright's own Chromium instead,
// a smoke test that is not representative of Vercel.
// FRESH=1 runs every request in a new child process, the closest a machine
// gets to a cold start (process start plus the first launch).
//   node function-local.mjs            (port 8788)
//   FRESH=1 node function-local.mjs
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { launchFull, launchSlim, rateLimited, renderedCheck } from "./lib.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT ?? 8788);
const full = process.env.LAUNCH === "full";
const launch = full ? launchFull : launchSlim;
const launcher = full ? "Playwright's full Chromium: a smoke test, not representative of Vercel" : `@sparticuz/chromium on ${process.platform}/${process.arch}`;

async function handler(request) {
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
    const result = await renderedCheck(url, launch);
    return Response.json(result, { status: result.status, headers: { "cache-control": "no-store" } });
  } catch (err) {
    // The error's name and message go back to the measurer, so a run that never started a browser is visible as such.
    return Response.json({ ok: false, error: /stopped after/.test(err.message) ? "time_cap" : "render_failed", name: err.name, message: String(err.message).slice(0, 500) }, { status: 422, headers: { "cache-control": "no-store" } });
  }
}

if (process.argv.includes("--child")) {
  // One request, read from stdin as JSON, answered on stdout.
  let input = "";
  for await (const chunk of process.stdin) input += chunk;
  const res = await handler(new Request("http://local/api/render", { method: "POST", headers: { "content-type": "application/json" }, body: input }));
  process.stdout.write(JSON.stringify({ status: res.status, body: await res.json(), rssMb: Math.round(process.memoryUsage().rss / 1048576) }));
  process.exit(0);
}

// The launch check: one browser start and stop before anything listens.
try {
  const started = Date.now();
  const browser = await launch({ webmcp: true });
  const version = browser.version();
  await browser.close();
  console.log(`launch check ok: ${launcher}, Chromium ${version}, ${Date.now() - started} ms`);
} catch (err) {
  console.error(`launch check FAILED: ${launcher}\n${err.name}: ${err.message}\n`);
  console.error(full ? "Install Playwright's Chromium: npx playwright install chromium" : "The slim Chromium only runs on Linux x64. On a Mac, run this variant in the linux/amd64 container (spike/rendered/README.md), or LAUNCH=full for a smoke test that is not representative of Vercel.");
  process.exit(1);
}

function runFresh(body) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [path.join(here, "function-local.mjs"), "--child"], { stdio: ["pipe", "pipe", "inherit"], env: process.env });
    let out = "";
    child.stdout.on("data", (d) => (out += d));
    child.on("close", () => {
      try {
        resolve(JSON.parse(out));
      } catch (err) {
        reject(err);
      }
    });
    child.stdin.end(body);
  });
}

createServer(async (req, res) => {
  if (req.method === "GET" && req.url === "/healthz") {
    res.writeHead(200, { "content-type": "application/json" });
    return res.end(JSON.stringify({ ok: true, launcher, fresh: process.env.FRESH === "1" }));
  }
  let body = "";
  for await (const chunk of req) body += chunk;
  const started = Date.now();
  let status = 500;
  let payload = { ok: false, error: "render_failed" };
  let rssMb = Math.round(process.memoryUsage().rss / 1048576);
  try {
    if (process.env.FRESH === "1") ({ status, body: payload, rssMb } = await runFresh(body));
    else {
      const r = await handler(new Request("http://local/api/render", { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": req.socket.remoteAddress ?? "" }, body }));
      status = r.status;
      payload = await r.json();
      rssMb = Math.round(process.memoryUsage().rss / 1048576);
    }
  } catch (err) {
    payload = { ok: false, error: "render_failed", name: err.name, message: String(err.message).slice(0, 500) };
  }
  res.writeHead(status, { "content-type": "application/json", "x-elapsed-ms": String(Date.now() - started), "x-rss-mb": String(rssMb) });
  res.end(JSON.stringify(payload));
}).listen(port, "0.0.0.0", () => console.log(`function handler on :${port} (${launcher}; ${process.env.FRESH === "1" ? "fresh process per request" : "warm"})`));
