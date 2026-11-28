import Link from "next/link";
import { Logo } from "./Logo";

const NAV = [
  { href: "/posts", label: "Posts" },
  { href: "/site", label: "Site check" },
  { href: "/methodology", label: "Methodology" },
  { href: "/about", label: "About" },
];

export function SiteHeader() {
  return (
    <header className="w-full">
      <div className="mx-auto flex max-w-[1040px] flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-5 sm:px-6">
        <Logo />
        <nav aria-label="Main">
          <ul className="flex items-center gap-5 text-sm text-muted">
            {NAV.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="hover:text-text">
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  );
}
