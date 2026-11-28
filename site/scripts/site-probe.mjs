// Times the raw requests site mode makes for a domain, with the same HTTP
// client the checker uses. Run it when a site check is slow:
//   node scripts/site-probe.mjs example.com
import { Agent, fetch as undiciFetch } from "undici";

const domain = process.argv[2] ?? "example.com";
const agent = new Agent({ connect: { timeout: 5000 }, headersTimeout: 10000, bodyTimeout: 10000 });
const t0 = Date.now();
const lap = (label) => console.log(`${String(Date.now() - t0).padStart(6)} ms  ${label}`);

for (const path of ["/robots.txt", "/llms.txt", "/sitemap.xml", "/"]) {
  const started = Date.now();
  try {
    const res = await undiciFetch(`https://${domain}${path}`, {
      dispatcher: agent,
      redirect: "manual",
      signal: AbortSignal.timeout(10000),
      headers: { "user-agent": "geo-observatory-checker/0.2 (+https://github.com/renangarciasoz/geo-observatory)", accept: "*/*" },
    });
    const text = await res.text();
    lap(`${path} ${res.status} ${res.headers.get("content-type") ?? ""} ${text.length} chars (${Date.now() - started} ms)`);
  } catch (e) {
    lap(`${path} error ${e.cause?.code ?? e.name}: ${e.cause?.message ?? e.message} (${Date.now() - started} ms)`);
  }
}
await agent.close();
