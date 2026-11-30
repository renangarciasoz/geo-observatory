/**
 * /llms-full.txt: the markdown version of every post, one after another,
 * each fetched from this deployment and converted the way the .md twins are
 * (lib/markdown.ts). Cached by the CDN for a day; nothing stored.
 */
import { NextResponse } from "next/server";
import { pageMarkdown } from "@/lib/markdown";
import { getAllPosts } from "@/lib/posts";
import { absolute, SITE_DESCRIPTION, SITE_NAME } from "@/lib/siteMeta";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const origin = new URL(request.url).origin;
  const parts: string[] = [`# ${SITE_NAME}`, "", `> ${SITE_DESCRIPTION}`, "", "The full text of every post, in reading order. Each section starts with the page's address.", ""];
  for (const post of getAllPosts()) {
    const pathname = `/posts/${post.slug}`;
    try {
      const res = await fetch(`${origin}${pathname}`, { headers: { accept: "text/html", "user-agent": "geo-observatory-markdown (the site's own markdown twins)" }, cache: "no-store" });
      if (res.status !== 200) continue;
      parts.push("---", "", `Source: ${absolute(pathname)}`, "", pageMarkdown(await res.text(), absolute(pathname)));
    } catch {
      // A page that cannot be read is left out; the index lists it.
    }
  }
  return new NextResponse(`${parts.join("\n")}\n`, { status: 200, headers: { "content-type": "text/markdown; charset=utf-8", "cache-control": "public, max-age=86400, s-maxage=86400" } });
}
