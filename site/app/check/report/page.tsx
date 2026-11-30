import type { Metadata } from "next";
import { ReportView } from "@/components/results/ReportView";
import { pageMetadata } from "@/lib/siteMeta";

/** The printable report. Noindex like every results page; the canonical names this page so no query variant competes with it (ADR 0026). */
export const metadata: Metadata = pageMetadata({
  title: "Report",
  description: "A printable report of one page's check.",
  path: "/check/report",
  noindex: true,
});

export default function ReportPage() {
  return <ReportView />;
}
