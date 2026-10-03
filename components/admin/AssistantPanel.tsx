"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { SparklesIcon, SentIcon, ArrowRight01Icon } from "@hugeicons/core-free-icons";
import { mdToHtml } from "@/lib/markdown";

type Proposal = { id: string; type: string; summary: string; params: Record<string, unknown> };
type Msg = { role: "user" | "assistant"; content: string; proposals?: Proposal[] };
type PState = Record<string, { status: "pending" | "approved" | "rejected" | "error"; message?: string }>;

export default function AssistantPanel({ greeting }: { greeting: string }) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [pstate, setPState] = useState<PState>({});
  const scroller = useRef<HTMLDivElement>(null);

  const send = async (text: string) => {
    const q = text.trim();
    if (!q || busy) return;
    const next = [...msgs, { role: "user" as const, content: q }];
    setMsgs(next);
    setInput("");
    setBusy(true);
    try {
      const res = await fetch("/api/admin/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next.map((m) => ({ role: m.role, content: m.content })) }),
      });
      const data = await res.json();
      setMsgs((m) => [...m, { role: "assistant", content: data.text || data.error || "No response.", proposals: data.proposedActions }]);
    } catch {
      setMsgs((m) => [...m, { role: "assistant", content: "Something went wrong reaching BIMZ AI." }]);
    } finally {
      setBusy(false);
      setTimeout(() => scroller.current?.scrollTo({ top: 1e9 }), 50);
    }
  };

  const decide = async (p: Proposal, approve: boolean) => {
    if (!approve) { setPState((s) => ({ ...s, [p.id]: { status: "rejected" } })); return; }
    setPState((s) => ({ ...s, [p.id]: { status: "pending" } }));
    const res = await fetch("/api/admin/ai/execute", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: p.type, params: p.params }),
    });
    const d = await res.json();
    setPState((s) => ({ ...s, [p.id]: { status: res.ok ? "approved" : "error", message: d.message || d.error } }));
  };

  const suggestions = [
    "How much did we make this week?",
    "What needs my attention today?",
    "Which products are low on stock?",
  ];

  return (
    <section className="adm-ai">
      <div className="adm-ai-head">
        <HugeiconsIcon icon={SparklesIcon} size={20} strokeWidth={1.7} />
        <b>BIMZ AI</b>
        <Link href="/admin/ai" className="adm-ai-full">Open full console <HugeiconsIcon icon={ArrowRight01Icon} size={13} strokeWidth={2} /></Link>
      </div>
      <div className="adm-ai-body" ref={scroller}>
        {msgs.length === 0 ? (
          <div className="adm-ai-greet">
            <p>Good to see you. {greeting}</p>
            <div className="adm-ai-suggest">
              {suggestions.map((s) => (
                <button key={s} type="button" onClick={() => send(s)}>
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          msgs.map((m, i) => (
            <div key={i}>
              {m.role === "assistant"
                ? <div className="adm-ai-msg assistant md" dangerouslySetInnerHTML={{ __html: mdToHtml(m.content) }} />
                : <div className={`adm-ai-msg ${m.role}`}>{m.content}</div>}
              {m.proposals?.map((p) => {
                const st = pstate[p.id];
                if (st?.status === "approved") return <div key={p.id} className="adm-ai-prop done">Done — {st.message}</div>;
                if (st?.status === "rejected") return <div key={p.id} className="adm-ai-prop rej">Rejected.</div>;
                if (st?.status === "error") return <div key={p.id} className="adm-ai-prop rej">Failed — {st.message}</div>;
                return (
                  <div key={p.id} className="adm-ai-prop">
                    <div className="adm-ai-prop-sum">{p.summary}</div>
                    <div className="adm-ai-prop-acts">
                      <button className="adm-btn" disabled={st?.status === "pending"} onClick={() => decide(p, true)}>{st?.status === "pending" ? "…" : "Approve"}</button>
                      <button className="adm-btn ghost" onClick={() => decide(p, false)}>Reject</button>
                    </div>
                  </div>
                );
              })}
            </div>
          ))
        )}
        {busy ? <div className="adm-ai-msg assistant muted">Thinking…</div> : null}
      </div>
      <form
        className="adm-ai-bar"
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
      >
        <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask BIMZ AI…" disabled={busy} />
        <button type="submit" disabled={busy || !input.trim()} aria-label="Send">
          <HugeiconsIcon icon={SentIcon} size={18} strokeWidth={1.8} />
        </button>
      </form>
    </section>
  );
}
