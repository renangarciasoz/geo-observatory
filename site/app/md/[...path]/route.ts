/**
 * The markdown twin of a page: /posts/length.md, /methodology.md, /index.md
 * (rewritten here by next.config.ts). The route fetches the page's own HTML
 * from this deployment, keeps the article or main content, and converts it
 * to markdown (lib/markdown.ts). Only the site's own indexable routes are
 * served; anything else is a 404. Nothing is stored; the answer is cached by
 * the CDN for an hour.
 */
import { NextResponse } from "next/server";
import { pageMarkdown } from "@/lib/markdown";
import { getAllPosts } from "@/lib/posts";
import { STATIC_ROUTES } from "@/lib/routes";
import { absolute } from "@/lib/siteMeta";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const USER_AGENT = "geo-observatory-markdown (the site's own markdown twins)";

function allowed(pathname: string): boolean {
  if (STATIC_ROUTES.some((r) => r.path === pathname)) return true;
  const m = /^\/posts\/([a-z0-9-]+)$/.exec(pathname);
  return Boolean(m && getAllPosts().some((p) => p.slug === m[1]));
}

export async function GET(request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  const pathname = path.length === 1 && path[0] === "index" ? "/" : `/${path.join("/")}`;
  if (!allowed(pathname)) return new NextResponse("Not found", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
  // The page is fetched from this deployment (the request's own origin), so a preview converts its own pages.
  const origin = new URL(request.url).origin;
  let html = "";
  try {
    const res = await fetch(`${origin}${pathname}`, { headers: { accept: "text/html", "user-agent": USER_AGENT }, cache: "no-store" });
    if (res.status !== 200) return new NextResponse("Not found", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
    html = await res.text();
  } catch {
    return new NextResponse("The page could not be read.", { status: 503, headers: { "content-type": "text/plain; charset=utf-8", "retry-after": "60" } });
  }
  const canonical = absolute(pathname);
  const body = `${pageMarkdown(html, canonical)}\nSource: ${canonical}\nMarkdown version generated from the page on ${new Date().toISOString().slice(0, 10)}.\n`;
  return new NextResponse(body, {
    status: 200,
    headers: { "content-type": "text/markdown; charset=utf-8", "cache-control": "public, max-age=3600, s-maxage=3600", link: `<${canonical}>; rel="canonical"` },
  });
}
