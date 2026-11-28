import { Card, CardEyebrow, CardFooter } from "./Card";

export interface StatCardProps {
  label: string;
  /** Already formatted. Every value comes from a data/public JSON. */
  value: string;
  /** Short unit or qualifier shown after the value. */
  unit?: string;
  /** Sample size behind the number, formatted. */
  n?: string;
  /** A change against a previous value, already formatted with its sign. */
  delta?: string;
  /** Where the number comes from, e.g. the JSON file name. */
  source?: string;
  /** Platform colour dot, when the number belongs to one platform. */
  color?: string;
}

/** Big number, label, n, optional delta. The number is the headline, the label explains it. */
export function StatCard({ label, value, unit, n, delta, source, color }: StatCardProps) {
  return (
    <Card padding="tight">
      <CardEyebrow>
        {color && <span className="mr-1.5 inline-block h-2 w-2 rounded-full align-middle" style={{ background: color }} aria-hidden="true" />}
        {label}
      </CardEyebrow>
      <p className="mt-1 flex flex-wrap items-baseline gap-x-1.5">
        <span className="display text-3xl font-semibold tabular leading-none">{value}</span>
        {unit && <span className="text-sm text-muted">{unit}</span>}
        {delta && <span className="font-mono text-xs tabular text-muted">{delta}</span>}
      </p>
      {(n || source) && (
        <CardFooter className="pt-2">
          {n ? `n = ${n}` : ""}
          {n && source ? " · " : ""}
          {source}
        </CardFooter>
      )}
    </Card>
  );
}
