import { scoreBand } from "@/lib/weights";

const TONE_VAR = { ok: "var(--ok)", accent: "var(--accent)", warn: "var(--warn)" } as const;

/**
 * A score gauge in the Lighthouse style: an arc filled to the value, the
 * number in the middle, the label under it, coloured by the Lighthouse bands
 * (0 to 49 poor, 50 to 89 needs improvement, 90 to 100 good). A null value
 * draws an empty ring with a dash. Plain SVG, one accessible name.
 */
export function Gauge({ value, label, size = "sm", note }: { value: number | null; label: string; size?: "lg" | "sm"; note?: string }) {
  const px = size === "lg" ? 128 : 72;
  const stroke = size === "lg" ? 9 : 6;
  const r = (px - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = value === null ? 0 : Math.max(0, Math.min(100, value));
  const band = value === null ? null : scoreBand(value);
  const color = band ? TONE_VAR[band.tone] : "var(--muted)";
  const name = value === null ? `${label}: not applicable` : `${label}: ${value} of 100, ${band!.label.toLowerCase()}`;
  return (
    <div className="flex flex-col items-center gap-1.5" role="img" aria-label={name} title={note ?? name}>
      <svg width={px} height={px} viewBox={`0 0 ${px} ${px}`} aria-hidden="true" className="-rotate-90">
        <circle cx={px / 2} cy={px / 2} r={r} fill="none" stroke={color} strokeOpacity={0.18} strokeWidth={stroke} />
        {value !== null && <circle cx={px / 2} cy={px / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={`${(c * v) / 100} ${c}`} />}
        <text x="50%" y="50%" dominantBaseline="central" textAnchor="middle" transform={`rotate(90 ${px / 2} ${px / 2})`} className="display font-semibold tabular" style={{ fill: color, fontSize: size === "lg" ? 40 : 22 }}>
          {value === null ? "–" : value}
        </text>
      </svg>
      <span className={`${size === "lg" ? "text-base font-medium" : "text-xs text-muted"} text-center leading-tight`}>{label}</span>
    </div>
  );
}
