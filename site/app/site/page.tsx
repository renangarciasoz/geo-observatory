import type { Metadata } from "next";
import { Suspense } from "react";
import { SiteClient } from "@/components/site/SiteClient";
import { Container } from "@/components/layout/Container";

export const metadata: Metadata = {
  title: "Check a whole site",
  description: "Read a site's sitemap, check every page for blockers and data-backed checks in your browser, and see the issues grouped by type.",
};

export default function SitePage() {
  return (
    <Container className="py-8 sm:py-12">
      <Suspense fallback={<p className="text-sm text-muted">Loading&hellip;</p>}>
        <SiteClient />
      </Suspense>
    </Container>
  );
}
