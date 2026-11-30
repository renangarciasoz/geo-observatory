import type { Metadata } from "next";
import { Suspense } from "react";
import { JsonLdScript } from "@/components/JsonLd";
import { SiteClient } from "@/components/site/SiteClient";
import { SiteForm } from "@/components/site/SiteForm";
import { Container } from "@/components/layout/Container";
import { breadcrumbs, webPage } from "@/lib/jsonld";
import { pageMetadata } from "@/lib/siteMeta";

/**
 * Static, so the metadata lands in <head> and the title, text and form are
 * in the HTML without JavaScript. Only the run itself reads the query string,
 * inside the Suspense boundary. Runs (/site?domain=...) are kept out of
 * indexes by the canonical pointing here and by rel="nofollow" on every link
 * to a run; robots.txt no longer disallows them, so the canonical stays
 * readable (docs/seo-geo.md, ADR 0026).
 */
export const metadata: Metadata = pageMetadata({
  title: "Can AI search engines read every page of my site?",
  description: "Check every page of a site for the seven technical blockers and the data-backed checks, three pages at a time in your browser. The run is saved in your browser; nothing is stored on our side.",
  path: "/site",
});

export default function SitePage() {
  return (
    <Container className="py-8 sm:py-12">
      <JsonLdScript docs={[webPage("Check a whole site", "/site"), breadcrumbs([{ name: "Home", path: "/" }, { name: "Site check" }])]} />
      <div className="mx-auto max-w-[1100px]">
        <h1 className="text-3xl leading-tight sm:text-4xl">Check a whole site</h1>
        <p className="mt-3 max-w-[60ch] text-lg text-muted">
          Every page we can find, from the sitemap and by following links, checked three at a time in your browser. You get a site score, every page by status, your pages against the top sources,
          and the issues by how many pages they touch. The run is saved here, so you can come back to it.
        </p>
        <SiteForm />
        <Suspense fallback={null}>
          <SiteClient />
        </Suspense>
      </div>
    </Container>
  );
}
