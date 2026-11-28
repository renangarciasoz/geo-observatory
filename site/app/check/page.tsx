import type { Metadata } from "next";
import { Suspense } from "react";
import { CheckClient } from "@/components/results/CheckClient";
import { Container } from "@/components/layout/Container";

export const metadata: Metadata = {
  title: "Check a page",
  robots: { index: false },
};

export default function CheckPage() {
  return (
    <Container className="py-8 sm:py-12">
      <Suspense fallback={<p className="text-sm text-muted">Loading&hellip;</p>}>
        <CheckClient />
      </Suspense>
    </Container>
  );
}
