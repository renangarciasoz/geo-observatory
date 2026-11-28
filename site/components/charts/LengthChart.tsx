"use client";

import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { PLATFORMS } from "@/lib/findings";
import type { LengthCurvePoint } from "@/lib/benchmarks";
import { LENGTH_BANDS } from "@/lib/features";

export function LengthChart({ data }: { data: LengthCurvePoint[] }) {
  const rows = LENGTH_BANDS.map((band) => {
    const row: Record<string, string | number> = { band };
    for (const d of data) if (d.length_band === band) row[d.platform] = Number((d.median_pct * 100).toFixed(1));
    return row;
  });

  return (
    <ResponsiveContainer width="100%" height={300}>
      <LineChart data={rows} margin={{ top: 8, right: 16, bottom: 8, left: 0 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="band" tick={{ fontSize: 12 }} tickLine={false} />
        <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} tickLine={false} axisLine={false} width={36} unit="" />
        <Tooltip formatter={(value) => `${value} pct`} labelFormatter={(label) => `${label} words`} />
        <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
        {(Object.keys(PLATFORMS) as Array<keyof typeof PLATFORMS>).map((key) => (
          <Line
            key={key}
            type="monotone"
            dataKey={key}
            name={PLATFORMS[key].label}
            stroke={PLATFORMS[key].color}
            strokeWidth={2.5}
            dot={{ r: 3, strokeWidth: 0, fill: PLATFORMS[key].color }}
            activeDot={{ r: 5 }}
            isAnimationActive={false}
          />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}
