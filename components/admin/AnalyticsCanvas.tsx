"use client";

import { useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { SparklesIcon, SentIcon, HelpCircleIcon } from "@hugeicons/core-free-icons";
import ChartRender, { type ChartSpec } from "./ChartRender";

type ChartType = "bar" | "line" | "donut" | "table";
type Result = { prompt: string; narrative: string; helper: string; chart: ChartSpec; availableTypes: ChartType[]; note?: string };

const PRESETS = [
  "Revenue by category this quarter",
  "Net sales over the last 8 weeks",
  "Top products by revenue",
  "Consultation conversion funnel",
  "Order fulfilment funnel",
  "Inventory health",
  "Most popular wig-builder textures",
  "Tasks by status",
];

export default function AnalyticsCanvas() {
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<Result[]>([]);

  const run = async (q: string) => {
    const question = q.trim();
    if (!question || busy) return;
    setBusy(true);
    setPrompt("");
    try {
      const res = await fetch("/api/admin/analytics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: question }),
      });
      const d = await res.json();
      if (d.error) {
        setResults((r) => [{ prompt: question, narrative: d.error, helper: "", chart: { title: question, type: "bar", labels: [], series: [] }, availableTypes: ["bar"] }, ...r]);
      } else {
        setResults((r) => [{ prompt: question, ...d }, ...r]);
      }
    } catch {
      setResults((r) => [{ prompt: question, narrative: "Couldn't reach BIMZ AI.", helper: "", chart: { title: question, type: "bar", labels: [], series: [] }, availableTypes: ["bar"] }, ...r]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="anc">
      <form className="anc-bar" onSubmit={(e) => { e.preventDefault(); run(prompt); }}>
        <HugeiconsIcon icon={SparklesIcon} size={18} strokeWidth={1.7} />
        <input value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="Ask BIMZ AI to analyze anything — e.g. “revenue by category this month”" disabled={busy} />
        <button type="submit" disabled={busy || !prompt.trim()} aria-label="Analyze">
          <HugeiconsIcon icon={SentIcon} size={18} strokeWidth={1.8} />
        </button>
      </form>

      {results.length === 0 ? (
        <div className="anc-presets">
          <span>Try:</span>
          {PRESETS.map((p) => <button key={p} onClick={() => run(p)} disabled={busy}>{p}</button>)}
        </div>
      ) : null}

      {busy ? <div className="anc-loading">Analyzing…</div> : null}

      <div className="anc-feed">
        {results.map((r, i) => (
          <div className="anc-result" key={i}>
            <div className="anc-text">
              <div className="anc-q">{r.prompt}</div>
              <p className="anc-narrative">{r.narrative}</p>
              {r.helper ? (
                <div className="anc-helper">
                  <HugeiconsIcon icon={HelpCircleIcon} size={15} strokeWidth={1.7} />
                  <span>{r.helper}</span>
                </div>
              ) : null}
              {r.note ? <p className="anc-note">{r.note}</p> : null}
            </div>
            <div className="anc-chart">
              <ChartRender spec={r.chart} availableTypes={r.availableTypes} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
