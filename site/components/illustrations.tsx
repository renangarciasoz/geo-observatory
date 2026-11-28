/**
 * Inline SVG illustrations in the brand palette. Strokes and fills use
 * currentColor and the CSS tokens so they adapt to the theme. No external
 * assets. Each one is a few hundred bytes.
 */

const PLANETS = { chatgpt: "#10a37f", google: "#4285f4", perplexity: "#20808d" };

function Page({
  x,
  y,
  w,
  h,
  lines,
  heading = true,
  rx = 10,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  lines: number;
  heading?: boolean;
  rx?: number;
}) {
  const pad = w * 0.14;
  const lineH = Math.max(3, h * 0.045);
  const gap = lineH * 2.2;
  const start = y + pad + (heading ? lineH * 2.4 : 0);
  const widths = [0.72, 0.6, 0.68, 0.5, 0.66, 0.58, 0.7, 0.45];
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={rx} fill="var(--surface)" stroke="currentColor" strokeOpacity="0.5" strokeWidth="2" />
      {heading && <rect x={x + pad} y={y + pad} width={w * 0.5} height={lineH * 1.4} rx={lineH * 0.7} fill="var(--accent-strong)" />}
      {Array.from({ length: lines }).map((_, i) => (
        <rect
          key={i}
          x={x + pad}
          y={start + i * gap}
          width={(w - pad * 2) * widths[i % widths.length]}
          height={lineH}
          rx={lineH / 2}
          fill="currentColor"
          fillOpacity="0.28"
        />
      ))}
    </g>
  );
}

function Planet({ cx, cy, r, color }: { cx: number; cy: number; r: number; color: string }) {
  return (
    <g>
      <circle cx={cx} cy={cy} r={r + 4} fill={color} fillOpacity="0.18" />
      <circle cx={cx} cy={cy} r={r} fill={color} />
    </g>
  );
}

/** Hero: a page with the three platforms orbiting it. The orbits turn slowly unless motion is reduced. */
export function HeroIllustration({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 360 300" className={className} role="img" aria-label="A web page with ChatGPT, Google AI Overviews and Perplexity orbiting around it">
      <g style={{ transformBox: "fill-box" }}>
        <ellipse cx="180" cy="150" rx="150" ry="118" fill="none" stroke="currentColor" strokeOpacity="0.18" strokeWidth="1.5" strokeDasharray="4 6" />
        <ellipse cx="180" cy="150" rx="112" ry="84" fill="none" stroke="currentColor" strokeOpacity="0.22" strokeWidth="1.5" />
      </g>
      <Page x={128} y={78} w={104} h={144} lines={6} />
      {/* Each planet floats in place so its label stays next to it. */}
      <g className="float">
        <Planet cx={320} cy={100} r={9} color={PLANETS.chatgpt} />
      </g>
      <g className="float float-2">
        <Planet cx={40} cy={190} r={8} color={PLANETS.google} />
      </g>
      <g className="float float-3">
        <Planet cx={236} cy={232} r={8} color={PLANETS.perplexity} />
      </g>
      <g fill="currentColor" fillOpacity="0.55" fontSize="11" fontFamily="var(--font-sans)">
        <text x="320" y="128" textAnchor="middle">ChatGPT</text>
        <text x="40" y="216" textAnchor="middle">Google</text>
        <text x="236" y="258" textAnchor="middle">Perplexity</text>
      </g>
    </svg>
  );
}

/** Small spot illustrations for the finding cards. 80 x 64 viewBox. */
export function FindingSpot({ slug, className = "h-14 w-auto" }: { slug: string; className?: string }) {
  const common = { viewBox: "0 0 80 64", className, "aria-hidden": true as const, focusable: "false" as const };
  switch (slug) {
    case "platforms":
      return (
        <svg {...common}>
          <Planet cx={22} cy={32} r={13} color={PLANETS.chatgpt} />
          <Planet cx={48} cy={24} r={7} color={PLANETS.google} />
          <Planet cx={62} cy={42} r={6} color={PLANETS.perplexity} />
          <g fill="var(--surface)">
            <circle cx={22} cy={32} r={4} />
            <circle cx={48} cy={24} r={2} />
            <circle cx={62} cy={42} r={1.6} />
          </g>
        </svg>
      );
    case "seo":
      return (
        <svg {...common}>
          <rect x="10" y="40" width="10" height="16" rx="3" fill="currentColor" fillOpacity="0.25" />
          <rect x="26" y="30" width="10" height="26" rx="3" fill="currentColor" fillOpacity="0.35" />
          <rect x="42" y="18" width="10" height="38" rx="3" fill="currentColor" fillOpacity="0.45" />
          <rect x="58" y="8" width="10" height="48" rx="3" fill="currentColor" fillOpacity="0.55" />
          <path d="M8 22c16 2 30 6 64 4" fill="none" stroke="var(--accent-strong)" strokeWidth="3" strokeLinecap="round" />
          <circle cx="72" cy="26" r="3.5" fill="var(--accent-strong)" />
        </svg>
      );
    case "length":
      return (
        <svg {...common}>
          <Page x={6} y={30} w={16} h={24} lines={1} rx={4} />
          <Page x={28} y={20} w={20} h={34} lines={2} rx={4} />
          <Page x={54} y={8} w={22} h={46} lines={4} rx={4} />
        </svg>
      );
    case "formats":
      return (
        <svg {...common}>
          <Page x={10} y={6} w={60} h={52} lines={0} rx={8} />
          <rect x="19" y="24" width="18" height="6" rx="3" fill={PLANETS.chatgpt} />
          <rect x="41" y="24" width="20" height="6" rx="3" fill="currentColor" fillOpacity="0.28" />
          <rect x="19" y="36" width="10" height="6" rx="3" fill="currentColor" fillOpacity="0.28" />
          <text x="34" y="42" fontSize="8" fontWeight="700" fill="var(--accent-strong)" fontFamily="var(--font-sans)">
            vs
          </text>
          <rect x="48" y="36" width="13" height="6" rx="3" fill="currentColor" fillOpacity="0.28" />
        </svg>
      );
    case "page-types":
      return (
        <svg {...common}>
          <Page x={6} y={10} w={20} h={44} lines={5} rx={4} />
          <Page x={30} y={26} w={20} h={28} lines={2} heading={false} rx={4} />
          <Page x={54} y={16} w={20} h={38} lines={3} rx={4} />
          <circle cx="70" cy="14" r="4" fill={PLANETS.perplexity} />
        </svg>
      );
    case "question-types":
      return (
        <svg {...common}>
          <text x="10" y="40" fontSize="30" fontWeight="700" fontFamily="var(--font-display)" fill="var(--accent-strong)">
            ?
          </text>
          <Page x={34} y={10} w={36} h={44} lines={4} rx={5} />
        </svg>
      );
    case "domain-types":
      return (
        <svg {...common}>
          {[
            [12, 20, 10, PLANETS.google],
            [34, 14, 7, "currentColor"],
            [54, 26, 9, PLANETS.chatgpt],
            [26, 44, 6, "currentColor"],
            [66, 48, 5, PLANETS.perplexity],
          ].map(([cx, cy, r, color], i) => (
            <circle key={i} cx={cx} cy={cy} r={r} fill={String(color)} fillOpacity={color === "currentColor" ? 0.3 : 1} />
          ))}
        </svg>
      );
    case "industries":
      return (
        <svg {...common}>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <rect key={i} x={8 + i * 11} y={14 + (i % 3) * 8} width={8} height={36 - (i % 3) * 8} rx={2} fill={i % 2 ? "var(--accent-strong)" : "currentColor"} fillOpacity={i % 2 ? 1 : 0.35} />
          ))}
        </svg>
      );
    case "structure":
      return (
        <svg {...common}>
          <Page x={22} y={6} w={36} h={52} lines={0} rx={6} />
          {[18, 26, 34, 42].map((y, i) => (
            <rect key={y} x="30" y={y} width={i % 2 === 0 ? 10 : 20} height="3" rx="1.5" fill="currentColor" fillOpacity={i % 2 === 0 ? 0.6 : 0.28} />
          ))}
          <path d="M62 50c6-6 6-26 12-30" fill="none" stroke="var(--accent-strong)" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="3 3" />
        </svg>
      );
    case "unreadable":
      return (
        <svg {...common}>
          <Page x={10} y={8} w={30} h={48} lines={3} rx={5} />
          <rect x="44" y="8" width="30" height="48" rx="5" fill="var(--surface)" stroke="currentColor" strokeOpacity="0.5" strokeWidth="2" strokeDasharray="4 3" />
          <path d="M52 24l14 16M66 24L52 40" stroke="var(--accent-strong)" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );
    case "top-source":
      return (
        <svg {...common}>
          <Page x={6} y={24} w={16} h={32} lines={1} rx={4} />
          <Page x={30} y={8} w={20} h={48} lines={4} rx={4} />
          <Page x={58} y={24} w={16} h={32} lines={1} rx={4} />
          <circle cx="40" cy="4" r="3.5" fill="var(--accent-strong)" />
        </svg>
      );
    case "model":
      return (
        <svg {...common}>
          <path d="M8 52L72 12" stroke="var(--accent-strong)" strokeWidth="2.5" strokeLinecap="round" />
          {[
            [14, 44],
            [22, 50],
            [30, 30],
            [38, 42],
            [46, 22],
            [54, 34],
            [62, 14],
            [68, 26],
          ].map(([cx, cy]) => (
            <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="3" fill="currentColor" fillOpacity="0.45" />
          ))}
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <Page x={22} y={6} w={36} h={52} lines={4} rx={6} />
        </svg>
      );
  }
}

/** Spot illustrations for the three page types. */
export function PageTypeSpot({ type, className = "h-16 w-auto" }: { type: string; className?: string }) {
  const common = { viewBox: "0 0 80 80", className, "aria-hidden": true as const, focusable: "false" as const };
  if (type === "Long reference articles") {
    return (
      <svg {...common}>
        <Page x={20} y={4} w={40} h={72} lines={8} rx={6} />
        <Planet cx={66} cy={14} r={5} color={PLANETS.google} />
      </svg>
    );
  }
  if (type === "Thin pages") {
    return (
      <svg {...common}>
        <Page x={22} y={22} w={36} h={36} lines={2} heading={false} rx={6} />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <Page x={22} y={10} w={36} h={60} lines={0} rx={6} />
      <rect x="28" y="20" width="18" height="4" rx="2" fill="var(--accent-strong)" />
      {[30, 38, 46, 54].map((y, i) => (
        <g key={y}>
          <rect x="28" y={y} width={i % 2 === 0 ? 12 : 22} height="3" rx="1.5" fill="currentColor" fillOpacity={i % 2 === 0 ? 0.6 : 0.28} />
        </g>
      ))}
      <Planet cx={64} cy={64} r={5} color={PLANETS.chatgpt} />
    </svg>
  );
}
