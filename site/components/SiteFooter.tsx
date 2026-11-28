import Link from "next/link";
import { ThemeToggle } from "./ThemeToggle";

export const REPO_URL = "https://github.com/renangarciasoz/geo-observatory";
export const DATA_URL = "https://github.com/yaojingang/GEOLab";

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-border">
      <div className="mx-auto flex max-w-[1040px] flex-col gap-4 px-4 py-8 text-sm text-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p className="max-w-[60ch]">
          Data:{" "}
          <a href={DATA_URL} className="underline underline-offset-2 hover:text-text">
            GEO Citation Lab
          </a>{" "}
          (CC BY 4.0), cleaned and aggregated for this site. We don&apos;t store the pages you check.
        </p>
        <div className="flex items-center gap-5">
          <Link href="/methodology" className="hover:text-text">
            Methodology
          </Link>
          <a href={REPO_URL} className="hover:text-text">
            GitHub
          </a>
          <ThemeToggle />
        </div>
      </div>
    </footer>
  );
}
