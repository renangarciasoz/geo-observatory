import Link from "next/link";
import { DATA_URL, REPO_URL } from "@/lib/siteMeta";
import { ThemeToggle } from "./ThemeToggle";

// Kept for older imports; the values live in lib/siteMeta.ts.
export { DATA_URL, REPO_URL };

const LINKS = [
  { href: "/posts", label: "Posts" },
  { href: "/site", label: "Site check" },
  { href: "/methodology", label: "Methodology" },
  { href: "/methodology#data", label: "Data" },
  { href: "/glossary", label: "Glossary" },
  { href: "/benchmark", label: "Benchmark agent" },
  { href: "/about", label: "About" },
];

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
        <nav aria-label="Footer">
          <ul className="flex flex-wrap items-center gap-x-5 gap-y-2">
            {LINKS.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="hover:text-text">
                  {l.label}
                </Link>
              </li>
            ))}
            <li>
              <a href={REPO_URL} className="hover:text-text">
                GitHub
              </a>
            </li>
            <li>
              <ThemeToggle />
            </li>
          </ul>
        </nav>
      </div>
    </footer>
  );
}
