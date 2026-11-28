import type { Metadata } from "next";
import { Suspense } from "react";
import { CheckClient } from "@/components/results/CheckClient";
import { Container } from "@/components/layout/Container";
import { pageMetadata } from "@/lib/siteMeta";

/** Results for one page. Always noindex: the content belongs to the page being checked, not to this site. */
export const metadata: Metadata = pageMetadata({
  title: "Check a page",
  description: "Blockers, measured features and data-backed checks for one page.",
  path: "/check",
  noindex: true,
});

export default function CheckPage() {
  return (
    <Container className="py-8 sm:py-12">
      <Suspense fallback={<p className="text-sm text-muted">Loading&hellip;</p>}>
        <CheckClient />
      </Suspense>
    </Container>
  );
}
