"use client";

import { Bar, BarChart, Cell, LabelList, ResponsiveContainer, XAxis, YAxis } from "recharts";
import { PLATFORMS, type PlatformKey } from "@/lib/findings";
import type { PlatformSummary } from "@/lib/benchmarks";

export function PlatformChart({ data }: { data: PlatformSummary[] }) {
  const rows = data.map((d) => ({
    key: d.platform,
    name: PLATFORMS[d.platform as PlatformKey].label,
    color: PLATFORMS[d.platform as PlatformKey].color,
    sources: Number(d.sources_per_answer.toFixed(1)),
    influence: Number(d.median_influence.toFixed(3)),
  }));

  return (
    <div className="grid gap-6 sm:grid-cols-2">
      <SmallBars title="Sources per answer" rows={rows} dataKey="sources" domainMax={20} />
      <SmallBars title="Median influence score" rows={rows} dataKey="influence" domainMax={0.3} />
    </div>
  );
}

function SmallBars({
  title,
  rows,
  dataKey,
  domainMax,
}: {
  title: string;
  rows: Array<{ key: string; name: string; color: string; sources: number; influence: number }>;
  dataKey: "sources" | "influence";
  domainMax: number;
}) {
  return (
    <div>
      <p className="mb-2 text-sm font-medium">{title}</p>
      <ResponsiveContainer width="100%" height={160}>
        <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 40, bottom: 4, left: 8 }}>
          <XAxis type="number" domain={[0, domainMax]} hide />
          <YAxis type="category" dataKey="name" width={140} tickLine={false} axisLine={false} tick={{ fontSize: 12 }} />
          <Bar dataKey={dataKey} radius={[0, 6, 6, 0]} isAnimationActive={false}>
            {rows.map((r) => (
              <Cell key={r.key} fill={r.color} />
            ))}
            <LabelList dataKey={dataKey} position="right" style={{ fontSize: 12, fill: "var(--text)" }} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
