import type { Metadata } from "next";
import { Suspense } from "react";
import { JsonLdScript } from "@/components/JsonLd";
import { SiteClient } from "@/components/site/SiteClient";
import { Container } from "@/components/layout/Container";
import { breadcrumbs } from "@/lib/jsonld";
import { pageMetadata } from "@/lib/siteMeta";

/**
 * Static, so the metadata lands in <head>. A page that reads searchParams is
 * dynamic and Next streams its metadata into <body>, which Lighthouse's SEO
 * audit does not count (docs/seo-geo.md). Runs (/site?domain=...) are kept out
 * of indexes by the canonical pointing here and the robots.txt disallow on
 * "/site?".
 */
export const metadata: Metadata = pageMetadata({
  title: "Can AI search engines read every page of my site?",
  description: "Check every page of a site for the seven technical blockers and the data-backed checks, three pages at a time in your browser. The run is saved in your browser; nothing is stored on our side.",
  path: "/site",
});

export default function SitePage() {
  return (
    <Container className="py-8 sm:py-12">
      <JsonLdScript docs={[breadcrumbs([{ name: "Home", path: "/" }, { name: "Site check" }])]} />
      <Suspense fallback={<p className="text-sm text-muted">Loading&hellip;</p>}>
        <SiteClient />
      </Suspense>
    </Container>
  );
}
