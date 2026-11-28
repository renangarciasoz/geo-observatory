"use client";

import { Bar, BarChart, Cell, LabelList, ReferenceLine, ResponsiveContainer, XAxis, YAxis } from "recharts";
import { PLATFORMS, type PlatformKey } from "@/lib/findings";
import type { DrCorrelation } from "@/lib/benchmarks";

export function SeoChart({ data }: { data: DrCorrelation[] }) {
  const rows = data.map((d) => ({
    key: d.platform,
    name: PLATFORMS[d.platform as PlatformKey].label,
    color: PLATFORMS[d.platform as PlatformKey].color,
    value: Number(d.cor_dr_influence.toFixed(2)),
  }));

  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={rows} layout="vertical" margin={{ top: 8, right: 24, bottom: 8, left: 8 }}>
        <XAxis type="number" domain={[-0.3, 0.1]} tickCount={5} tick={{ fontSize: 12 }} />
        <YAxis type="category" dataKey="name" width={150} tickLine={false} axisLine={false} tick={{ fontSize: 12 }} />
        <ReferenceLine x={0} stroke="var(--muted)" />
        <Bar dataKey="value" radius={[6, 0, 0, 6]} isAnimationActive={false}>
          {rows.map((r) => (
            <Cell key={r.key} fill={r.color} />
          ))}
          <LabelList dataKey="value" position="left" style={{ fontSize: 12, fill: "var(--text)" }} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
