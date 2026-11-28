import type { Metadata } from "next";
import { ReportView } from "@/components/results/ReportView";

export const metadata: Metadata = {
  title: "Report",
  robots: { index: false },
};

export default function ReportPage() {
  return <ReportView />;
}
