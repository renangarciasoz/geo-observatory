/**
 * /llms.txt (lib/llms.ts): the site described for language-model readers,
 * in the shape llmstxt.org proposes. An experiment in docs/seo-geo.md:
 * Google states the file has no effect on Search; nothing here is a finding.
 */
import { NextResponse } from "next/server";
import { llmsIndex } from "@/lib/llms";
import { getAllPosts, toMeta } from "@/lib/posts";

export const runtime = "nodejs";

export function GET() {
  return new NextResponse(llmsIndex(getAllPosts().map(toMeta)), { status: 200, headers: { "content-type": "text/markdown; charset=utf-8", "cache-control": "public, max-age=3600, s-maxage=3600" } });
}
