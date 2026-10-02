"use client";

import { useState } from "react";

type ChartType = "bar" | "line" | "donut" | "table";
export type ChartSpec = {
  title: string;
  type: ChartType;
  labels: string[];
  series: { name: string; values: number[] }[];
  unit?: string;
};

// Categorical palette (accessible, brand-leaning).
const PALETTE = ["#7a55d6", "#e08bb8", "#3fa9a0", "#e0a34a", "#5b8def", "#c0475c", "#6bbf6b", "#9a7bd6"];

const fmt = (n: number, unit?: string) =>
  unit === "$" ? `$${Math.round(n).toLocaleString()}` : `${Math.round(n).toLocaleString()}${unit && unit.length <= 2 ? unit : ""}`;

export default function ChartRender({ spec, availableTypes }: { spec: ChartSpec; availableTypes: ChartType[] }) {
  const [type, setType] = useState<ChartType>(spec.type);
  const types = availableTypes?.length ? availableTypes : ["bar", "table"];
  const s0 = spec.series?.[0]?.values ?? [];
  const hasData = spec.labels.length > 0 && s0.length > 0;

  return (
    <div className="cr">
      <div className="cr-head">
        <b>{spec.title}</b>
        {hasData ? (
          <div className="cr-switch">
            {(["bar", "line", "donut", "table"] as ChartType[])
              .filter((t) => types.includes(t))
              .map((t) => (
                <button key={t} className={type === t ? "on" : ""} onClick={() => setType(t)}>{t}</button>
              ))}
          </div>
        ) : null}
      </div>
      {!hasData ? (
        <div className="cr-empty">No data to chart yet.</div>
      ) : type === "table" ? (
        <Table spec={spec} />
      ) : type === "donut" ? (
        <Donut labels={spec.labels} values={s0} unit={spec.unit} />
      ) : type === "line" ? (
        <Line labels={spec.labels} values={s0} unit={spec.unit} />
      ) : (
        <Bars labels={spec.labels} values={s0} unit={spec.unit} />
      )}
    </div>
  );
}

function Bars({ labels, values, unit }: { labels: string[]; values: number[]; unit?: string }) {
  const max = Math.max(1, ...values);
  return (
    <div className="cr-bars">
      {labels.map((l, i) => (
        <div className="cr-bar-col" key={i}>
          <span className="cr-bar-val">{fmt(values[i], unit)}</span>
          <div className="cr-bar" style={{ height: `${Math.max(3, (values[i] / max) * 100)}%`, background: PALETTE[i % PALETTE.length] }} />
          <span className="cr-bar-lab" title={l}>{l}</span>
        </div>
      ))}
    </div>
  );
}

function Line({ labels, values, unit }: { labels: string[]; values: number[]; unit?: string }) {
  const max = Math.max(1, ...values);
  const w = 100, h = 60;
  const pts = values.map((v, i) => `${(i / Math.max(1, values.length - 1)) * w},${h - (v / max) * h}`).join(" ");
  return (
    <div className="cr-line">
      <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="cr-line-svg">
        <polyline points={pts} fill="none" stroke="#7a55d6" strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
        {values.map((v, i) => (
          <circle key={i} cx={(i / Math.max(1, values.length - 1)) * w} cy={h - (v / max) * h} r="1.6" fill="#7a55d6" vectorEffect="non-scaling-stroke" />
        ))}
      </svg>
      <div className="cr-line-labs">
        {labels.map((l, i) => <span key={i}>{l}<em>{fmt(values[i], unit)}</em></span>)}
      </div>
    </div>
  );
}

function Donut({ labels, values, unit }: { labels: string[]; values: number[]; unit?: string }) {
  const total = values.reduce((a, b) => a + b, 0) || 1;
  let acc = 0;
  const R = 16, C = 2 * Math.PI * R;
  return (
    <div className="cr-donut">
      <svg viewBox="0 0 40 40" className="cr-donut-svg">
        <circle cx="20" cy="20" r={R} fill="none" stroke="#efeaf5" strokeWidth="7" />
        {values.map((v, i) => {
          const frac = v / total;
          const dash = `${frac * C} ${C}`;
          const el = (
            <circle key={i} cx="20" cy="20" r={R} fill="none" stroke={PALETTE[i % PALETTE.length]} strokeWidth="7"
              strokeDasharray={dash} strokeDashoffset={-acc * C} transform="rotate(-90 20 20)" />
          );
          acc += frac;
          return el;
        })}
      </svg>
      <ul className="cr-legend">
        {labels.map((l, i) => (
          <li key={i}><span style={{ background: PALETTE[i % PALETTE.length] }} /> {l} — <b>{fmt(values[i], unit)}</b> ({Math.round((values[i] / total) * 100)}%)</li>
        ))}
      </ul>
    </div>
  );
}

function Table({ spec }: { spec: ChartSpec }) {
  return (
    <table className="adm-table cr-table">
      <thead><tr><th></th>{spec.series.map((s) => <th key={s.name}>{s.name}</th>)}</tr></thead>
      <tbody>
        {spec.labels.map((l, i) => (
          <tr key={i}><td>{l}</td>{spec.series.map((s) => <td key={s.name}>{fmt(s.values[i] ?? 0, spec.unit)}</td>)}</tr>
        ))}
      </tbody>
    </table>
  );
}
