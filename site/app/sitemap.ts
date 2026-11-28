import type { MetadataRoute } from "next";
import { gitLastModified } from "@/lib/lastmod";
import { getAllPosts } from "@/lib/posts";
import { STATIC_ROUTES } from "@/lib/routes";
import { absolute } from "@/lib/siteMeta";

/**
 * /sitemap.xml: the indexable pages with a real last-modified date where one
 * is known (docs/seo-geo.md). Google ignores priority and changefreq, so
 * neither is set.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const pages: MetadataRoute.Sitemap = STATIC_ROUTES.map((r) => {
    const date = gitLastModified(r.files);
    return { url: absolute(r.path), ...(date ? { lastModified: date } : {}) };
  });
  for (const p of getAllPosts()) {
    pages.push({ url: absolute(`/posts/${p.slug}`), ...(p.updated ? { lastModified: p.updated } : {}) });
  }
  return pages;
}
