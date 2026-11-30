// Runs the function handler locally over HTTP so measure.mjs can time it the
// way it times the service. With FRESH=1 every request runs in a new child
// process, which is the closest a laptop gets to a cold start (process start
// plus the slim Chromium's first launch); without it the process stays warm.
//   node function-local.mjs            (port 8788)
//   FRESH=1 node function-local.mjs
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT ?? 8788);

if (process.argv.includes("--child")) {
  // One request, read from stdin as JSON, answered on stdout.
  const { handler } = await import("./function.mjs");
  let input = "";
  for await (const chunk of process.stdin) input += chunk;
  const res = await handler(new Request("http://local/api/render", { method: "POST", headers: { "content-type": "application/json" }, body: input }));
  process.stdout.write(JSON.stringify({ status: res.status, body: await res.json(), rssMb: Math.round(process.memoryUsage().rss / 1048576) }));
  process.exit(0);
}

const { handler } = await import("./function.mjs");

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
    payload = { ok: false, error: err.message };
  }
  res.writeHead(status, { "content-type": "application/json", "x-elapsed-ms": String(Date.now() - started), "x-rss-mb": String(rssMb) });
  res.end(JSON.stringify(payload));
}).listen(port, () => console.log(`function handler on :${port} (${process.env.FRESH === "1" ? "fresh process per request" : "warm"})`));
