"use client";

import { useRef, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { SparklesIcon, SentIcon, PackageIcon, CheckmarkCircle02Icon } from "@hugeicons/core-free-icons";
import { mdToHtml } from "@/lib/markdown";
import { sanitizeHtml } from "@/lib/sanitizeHtml";

type ResultItem = { tool: string; data: Record<string, unknown> };
type Proposal = { id: string; type: string; summary: string; params: Record<string, unknown> };
type Msg = { role: "user" | "assistant"; content: string; results?: ResultItem[]; proposals?: Proposal[] };
type PState = Record<string, { status: "pending" | "approved" | "rejected" | "error"; message?: string }>;

type InvRow = { variantId: string; product: string; variant: string; available: number; sku: string | null };

export default function AiConsole({ greeting }: { greeting: string }) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [pstate, setPState] = useState<PState>({});
  const scroller = useRef<HTMLDivElement>(null);
  const scroll = () => setTimeout(() => scroller.current?.scrollTo({ top: 1e9, behavior: "smooth" }), 60);

  const send = async (text: string) => {
    const q = text.trim();
    if (!q || busy) return;
    const history = [...msgs, { role: "user" as const, content: q }];
    setMsgs(history);
    setInput("");
    setBusy(true);
    scroll();
    try {
      const res = await fetch("/api/admin/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: history.map((m) => ({ role: m.role, content: m.content })) }),
      });
      const d = await res.json();
      setMsgs((m) => [...m, { role: "assistant", content: d.text || d.error || "No response.", results: d.results, proposals: d.proposedActions }]);
    } catch {
      setMsgs((m) => [...m, { role: "assistant", content: "Something went wrong reaching BIMZ AI." }]);
    } finally {
      setBusy(false);
      scroll();
    }
  };

  // Quick action → a server-persisted proposal (same bound-approval path as the AI).
  const quickAdjust = async (row: InvRow, delta: number) => {
    const res = await fetch("/api/admin/ai/propose", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ variantId: row.variantId, delta }),
    });
    const d = await res.json();
    if (!res.ok || !d.id) {
      setMsgs((m) => [...m, { role: "assistant", content: d.error || "Couldn't prepare that change." }]);
      return;
    }
    setMsgs((m) => [...m, { role: "assistant", content: "Please confirm this change:", proposals: [{ id: d.id, type: d.type, summary: d.summary, params: d.params }] }]);
    scroll();
  };

  const decide = async (p: Proposal, approve: boolean) => {
    if (!approve) {
      setPState((s) => ({ ...s, [p.id]: { status: "rejected" } }));
      return;
    }
    setPState((s) => ({ ...s, [p.id]: { status: "pending" } }));
    const res = await fetch("/api/admin/ai/execute", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ proposalId: p.id }),
    });
    const d = await res.json();
    setPState((s) => ({ ...s, [p.id]: { status: res.ok ? "approved" : "error", message: d.message || d.error } }));
  };

  const suggestions = ["What stock is low?", "How much did we make this week?", "What needs my attention today?"];

  return (
    <div className="aic">
      <div className="aic-body" ref={scroller}>
        {msgs.length === 0 ? (
          <div className="aic-greet">
            <div className="aic-greet-ic"><HugeiconsIcon icon={SparklesIcon} size={26} strokeWidth={1.6} /></div>
            <p>Good to see you. {greeting}</p>
            <div className="aic-suggest">
              {suggestions.map((s) => (
                <button key={s} onClick={() => send(s)}>{s}</button>
              ))}
            </div>
          </div>
        ) : (
          msgs.map((m, i) => (
            <div key={i} className={`aic-msg ${m.role}`}>
              {m.content ? (m.role === "assistant"
                ? <div className="aic-bubble md" dangerouslySetInnerHTML={{ __html: mdToHtml(m.content) }} />
                : <div className="aic-bubble">{m.content}</div>) : null}
              {m.results?.map((r, ri) => (
                <ResultCard key={ri} result={r} onQuickAdjust={quickAdjust} onReference={(t) => setInput(t)} />
              ))}
              {m.proposals?.map((p) => (
                <ProposalCard key={p.id} proposal={p} state={pstate[p.id]} onDecide={decide} />
              ))}
            </div>
          ))
        )}
        {busy ? <div className="aic-msg assistant"><div className="aic-bubble muted">Thinking…</div></div> : null}
      </div>

      <form className="aic-bar" onSubmit={(e) => { e.preventDefault(); send(input); }}>
        <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask BIMZ AI, or say e.g. “increase Helena stock by 10”…" disabled={busy} />
        <button type="submit" disabled={busy || !input.trim()} aria-label="Send">
          <HugeiconsIcon icon={SentIcon} size={18} strokeWidth={1.8} />
        </button>
      </form>
    </div>
  );
}

function ResultCard({
  result,
  onQuickAdjust,
  onReference,
}: {
  result: ResultItem;
  onQuickAdjust: (row: InvRow, delta: number) => void;
  onReference: (text: string) => void;
}) {
  if (result.tool === "getInventory") {
    const low = (result.data.low as InvRow[]) ?? [];
    const out = (result.data.out as InvRow[]) ?? [];
    const rows = [...out, ...low];
    if (rows.length === 0) return <div className="aic-card"><p className="adm-empty">All tracked stock is above threshold.</p></div>;
    return (
      <div className="aic-card">
        <div className="aic-card-head"><HugeiconsIcon icon={PackageIcon} size={16} strokeWidth={1.7} /> Low &amp; out-of-stock · {out.length} out · {low.length} low</div>
        <ul className="aic-inv scroll">
          {rows.map((r) => (
            <li key={r.variantId}>
              <button className="aic-inv-name" onClick={() => onReference(`Increase "${r.product}"${r.variant ? ` (${r.variant})` : ""} stock by `)} title="Reference in a question">
                {r.product}{r.variant ? ` · ${r.variant}` : ""}
              </button>
              <span className={`aic-inv-qty ${r.available <= 0 ? "out" : "low"}`}>{r.available}</span>
              <span className="aic-inv-acts">
                <button onClick={() => onQuickAdjust(r, 5)}>+5</button>
                <button onClick={() => onQuickAdjust(r, 10)}>+10</button>
                <button onClick={() => onQuickAdjust(r, -1)}>−1</button>
              </span>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  if (result.tool === "findVariants") {
    const vars = (result.data.variants as InvRow[]) ?? [];
    if (!vars.length) return <div className="aic-card"><p className="adm-empty">No products matched.</p></div>;
    return (
      <div className="aic-card">
        <div className="aic-card-head"><HugeiconsIcon icon={PackageIcon} size={16} strokeWidth={1.7} /> Matching products</div>
        <ul className="aic-inv">
          {vars.map((r) => (
            <li key={r.variantId}>
              <button className="aic-inv-name" onClick={() => onReference(`Increase "${r.product}"${r.variant ? ` (${r.variant})` : ""} stock by `)} title="Reference in a question">
                {r.product}{r.variant ? ` · ${r.variant}` : ""}
              </button>
              <span className="aic-inv-qty low">{r.available}</span>
              <span className="aic-inv-acts">
                <button onClick={() => onQuickAdjust(r, 5)}>+5</button>
                <button onClick={() => onQuickAdjust(r, 10)}>+10</button>
                <button onClick={() => onQuickAdjust(r, -1)}>−1</button>
              </span>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  if (result.tool === "getRevenue") {
    const d = result.data as { netSales?: number; orders?: number; currency?: string; dataSource?: string; note?: string };
    return (
      <div className="aic-card">
        <div className="aic-card-head">Revenue</div>
        <div className="aic-stat"><b>{(d.currency || "CAD")} {Math.round(d.netSales || 0).toLocaleString()}</b> net · {d.orders || 0} orders</div>
        <small className="adm-muted">{d.note || `Source: ${d.dataSource}`}</small>
      </div>
    );
  }

  if (result.tool === "getTasks") {
    const tasks = (result.data.tasks as { id: string; title: string; priority: string }[]) ?? [];
    if (!tasks.length) return null;
    return (
      <div className="aic-card">
        <div className="aic-card-head">Tasks</div>
        <ul className="aic-simple">{tasks.map((t) => <li key={t.id}><span className={`adm-pill prio-${t.priority}`}>{t.priority}</span> {t.title}</li>)}</ul>
      </div>
    );
  }

  // Lists from the newer skills (consultations, builds, shipping, clients, emails).
  if (Array.isArray(result.data.items)) {
    const items = result.data.items as { title: string; sub?: string; status?: string; href?: string | null }[];
    const heading = (result.data.heading as string) || "Results";
    const missing = (result.data.missingRequiredForms as string[] | undefined) ?? [];
    if (!items.length) return <div className="aic-card"><p className="adm-empty">{heading}: nothing to show.</p></div>;
    return (
      <div className="aic-card">
        <div className="aic-card-head">{heading} · {String(result.data.count ?? items.length)}</div>
        {missing.length ? <p className="aic-warn">Missing medical forms: {missing.join(", ")}</p> : null}
        <ul className="aic-links">
          {items.map((it, i) => {
            const body = (
              <>
                <span className="aic-links-main"><b>{it.title}</b>{it.sub ? <small>{it.sub}</small> : null}</span>
                {it.status ? <span className="adm-pill">{it.status}</span> : null}
              </>
            );
            return <li key={i}>{it.href ? <a href={it.href}>{body}</a> : <div>{body}</div>}</li>;
          })}
        </ul>
      </div>
    );
  }

  if (result.tool === "getPipelineSummary") {
    const tracks = (result.data.tracks as Record<string, Record<string, number>>) ?? {};
    return (
      <div className="aic-card">
        <div className="aic-card-head">Pipelines</div>
        <ul className="aic-simple">
          {Object.entries(tracks).map(([t, cols]) => (
            <li key={t}><b>{t}:</b> {Object.entries(cols).map(([c, n]) => `${c} ${n}`).join(" · ")}</li>
          ))}
        </ul>
        <a className="adm-muted" href="/admin/pipeline">Open the pipeline →</a>
      </div>
    );
  }

  return null;
}

function ProposalCard({
  proposal,
  state,
  onDecide,
}: {
  proposal: Proposal;
  state?: { status: string; message?: string };
  onDecide: (p: Proposal, approve: boolean) => void;
}) {
  if (state?.status === "approved") {
    return <div className="aic-proposal done"><HugeiconsIcon icon={CheckmarkCircle02Icon} size={16} strokeWidth={1.8} /> Done — {state.message}</div>;
  }
  if (state?.status === "rejected") return <div className="aic-proposal rej">Rejected — no change made.</div>;
  if (state?.status === "error") return <div className="aic-proposal rej">Failed — {state.message}</div>;

  const after = proposal.params?.after as string | undefined;
  const before = proposal.params?.before as string | undefined;

  return (
    <div className="aic-proposal">
      <div className="aic-proposal-sum">{proposal.summary}</div>
      {proposal.type === "description_update" && after ? (
        <div className="aic-diff">
          {before ? (
            <details>
              <summary>Current description</summary>
              <div className="aic-diff-box old" dangerouslySetInnerHTML={{ __html: sanitizeHtml(before) }} />
            </details>
          ) : null}
          <div className="aic-diff-label">Proposed</div>
          <div className="aic-diff-box new" dangerouslySetInnerHTML={{ __html: sanitizeHtml(after) }} />
        </div>
      ) : null}
      {proposal.type === "name_update" ? (
        <div className="aic-diff">
          <div className="aic-diff-box old">{String(proposal.params?.before ?? "")}</div>
          <div className="aic-diff-label">New name</div>
          <div className="aic-diff-box new">{String(proposal.params?.after ?? "")}</div>
        </div>
      ) : null}
      {proposal.type === "sale_create" ? (
        <div className="aic-diff">
          <div className="aic-diff-box new">
            Code <b>{String(proposal.params?.code ?? "")}</b> · {String(proposal.params?.percent ?? "")}% off · {String(proposal.params?.targetLabel ?? "all products")}
            {proposal.params?.endsOn ? <> · ends {String(proposal.params?.endsOn)}</> : null}
          </div>
        </div>
      ) : null}
      <div className="aic-proposal-acts">
        <button className="adm-btn" disabled={state?.status === "pending"} onClick={() => onDecide(proposal, true)}>
          {state?.status === "pending" ? "Applying…" : "Approve"}
        </button>
        <button className="adm-btn ghost" disabled={state?.status === "pending"} onClick={() => onDecide(proposal, false)}>Reject</button>
      </div>
    </div>
  );
}
