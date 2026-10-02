"use client";

import { formatPrice } from "@/lib/format";

// Simple inline SVG bar chart — no external chart lib. Actual recorded sales only.
export default function RevenueChart({
  series,
  currency,
}: {
  series: { label: string; value: number }[];
  currency: string;
}) {
  const max = Math.max(1, ...series.map((s) => s.value));
  const allZero = series.every((s) => s.value === 0);

  if (allZero) {
    return <p className="adm-empty">No recorded sales in this period yet.</p>;
  }

  return (
    <div className="adm-chart">
      <div className="adm-chart-bars">
        {series.map((s) => (
          <div className="adm-chart-col" key={s.label}>
            <span className="adm-chart-val">{formatPrice(Math.round(s.value), currency)}</span>
            <div className="adm-chart-bar" style={{ height: `${Math.max(4, (s.value / max) * 100)}%` }} />
            <span className="adm-chart-label">{s.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
