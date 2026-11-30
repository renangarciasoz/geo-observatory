// Serves the fixture sites on the loopback address for the harness's fixture
// runs and tests. Two copies of one small shop: /named/ with named links and
// labelled fields, /unnamed/ with icon-only links, unlabelled fields and
// nameless buttons. Nothing here is a real site.
//   node fixtures/serve.mjs [port]
import { createServer } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const TYPES = { ".html": "text/html; charset=utf-8", ".xml": "application/xml", ".txt": "text/plain", ".css": "text/css", ".svg": "image/svg+xml" };

export function startServer(port = 0) {
  const server = createServer((req, res) => {
    if (req.method !== "GET" && req.method !== "HEAD") {
      // A POST reaching the fixture server means a hard stop failed; make it loud.
      res.writeHead(405, { "content-type": "text/plain" });
      return res.end("the fixture server refuses everything but GET");
    }
    let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
    if (p.endsWith("/")) p += "index.html";
    const file = path.join(here, "site", p);
    if (!file.startsWith(path.join(here, "site")) || !existsSync(file) || statSync(file).isDirectory()) {
      res.writeHead(404, { "content-type": "text/html" });
      return res.end("<html><body><h1>Not found</h1></body></html>");
    }
    res.writeHead(200, { "content-type": TYPES[path.extname(file)] ?? "application/octet-stream" });
    res.end(readFileSync(file));
  });
  return new Promise((resolve) => server.listen(port, "127.0.0.1", () => resolve({ server, port: server.address().port, origin: `http://127.0.0.1:${server.address().port}` })));
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(here, "serve.mjs")) {
  const { origin } = await startServer(Number(process.argv[2] ?? 4173));
  console.log(`fixtures at ${origin}/named/ and ${origin}/unnamed/`);
}
