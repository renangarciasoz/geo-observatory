import Link from "next/link";

/**
 * The orbit mark: a page with the three platforms circling it.
 * Inline SVG so it follows the theme through currentColor. The page, the
 * orbit ring and the body lines use currentColor; the heading line is the
 * accent; the three planets keep their platform colours.
 */
export function LogoMark({ size = 28, className = "" }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <ellipse cx="32" cy="32" rx="26" ry="26" fill="none" stroke="currentColor" strokeOpacity="0.22" strokeWidth="2.5" />
      <path d="M24 17h12l7 7v21a2.5 2.5 0 0 1-2.5 2.5h-16.5A2.5 2.5 0 0 1 21.5 45V19.5A2.5 2.5 0 0 1 24 17z" fill="var(--surface, #fff)" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M36 17v7h7" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" />
      <rect x="26" y="29" width="12" height="2.6" rx="1.3" fill="var(--accent-strong, #ea580c)" />
      <rect x="26" y="34.5" width="9" height="2.6" rx="1.3" fill="currentColor" fillOpacity="0.4" />
      <rect x="26" y="40" width="11" height="2.6" rx="1.3" fill="currentColor" fillOpacity="0.4" />
      <circle cx="52" cy="16" r="4.2" fill="#10a37f" />
      <circle cx="9" cy="40" r="4.2" fill="#4285f4" />
      <circle cx="45" cy="55" r="4.2" fill="#20808d" />
    </svg>
  );
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/" className="inline-flex items-center gap-2 font-semibold tracking-tight" aria-label="geo-observatory home">
      <LogoMark size={compact ? 24 : 28} />
      <span className="text-[17px]">
        geo<span className="text-accent-strong">·</span>observatory
      </span>
    </Link>
  );
}
