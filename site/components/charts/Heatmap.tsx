import type { IndustryLift } from "@/lib/benchmarks";

const FORMAT_ORDER = ["numbers", "definition", "comparison", "howto", "qa format"];
const FORMAT_LABEL: Record<string, string> = {
  numbers: "Numbers",
  definition: "Definition",
  comparison: "Comparison",
  howto: "How-to",
  "qa format": "Q&A",
};

function titleCase(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Diverging fill around lift = 1. Explicit colours so the cell text stays readable in both themes. */
function fill(lift: number): { bg: string; fg: string } {
  if (lift >= 1) {
    const t = Math.min((lift - 1) / 4, 1); // 1 -> 5
    const l = 97 - t * 52; // lightness 97% -> 45%
    return { bg: `hsl(213 60% ${l}%)`, fg: t > 0.45 ? "#ffffff" : "#171717" };
  }
  const t = Math.min((1 - lift) / 0.5, 1); // 1 -> 0.5
  const l = 97 - t * 40;
  return { bg: `hsl(8 60% ${l}%)`, fg: t > 0.6 ? "#ffffff" : "#171717" };
}

/** Industry x format grid of raw lift values, as a real table so it reads without colour. */
export function Heatmap({ data }: { data: IndustryLift[] }) {
  const industries = Array.from(new Set(data.map((d) => d.category)));
  const lookup = new Map(data.map((d) => [`${d.category}|${d.format}`, d.lift]));

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[460px] border-separate border-spacing-1 text-sm">
        <thead>
          <tr>
            <th scope="col" className="text-left text-xs font-medium text-muted">
              Industry
            </th>
            {FORMAT_ORDER.map((f) => (
              <th key={f} scope="col" className="text-center text-xs font-medium text-muted">
                {FORMAT_LABEL[f]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {industries.map((ind) => (
            <tr key={ind}>
              <th scope="row" className="text-left text-sm font-normal">
                {titleCase(ind)}
              </th>
              {FORMAT_ORDER.map((f) => {
                const lift = lookup.get(`${ind}|${f}`);
                if (lift === undefined) return <td key={f} />;
                const c = fill(lift);
                return (
                  <td key={f} className="rounded-md text-center font-mono tabular-nums" style={{ background: c.bg, color: c.fg, padding: "10px 4px" }}>
                    {lift.toFixed(1)}x
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 text-xs text-muted">Lift = median influence with the format divided by median influence without it. Above 1 helps, below 1 hurts. Not adjusted for page length.</p>
    </div>
  );
}
