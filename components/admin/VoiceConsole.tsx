"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Mic01Icon, SparklesIcon, CheckmarkCircle02Icon } from "@hugeicons/core-free-icons";
import { mdToHtml } from "@/lib/markdown";

type Proposal = { id: string; type: string; summary: string; params: Record<string, unknown> };
type ResultItem = { tool: string; data: Record<string, unknown> };
type Msg = { role: "user" | "assistant"; content: string; results?: ResultItem[]; proposals?: Proposal[] };
type PState = Record<string, { status: "pending" | "approved" | "rejected" | "error"; message?: string }>;

// Minimal Web Speech API typings (not in the TS DOM lib).
type SRAlt = { transcript: string };
type SRResult = { 0: SRAlt; isFinal: boolean };
type SREvent = { results: { length: number; [i: number]: SRResult } };
type SpeechRec = {
  lang: string; interimResults: boolean; continuous: boolean;
  start: () => void; stop: () => void;
  onresult: ((e: SREvent) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
};

function plainText(md: string): string {
  return md.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/[*_`#>]/g, "").replace(/\s+/g, " ").trim();
}

export default function VoiceConsole({ greeting }: { greeting: string }) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const [input, setInput] = useState("");
  const [speakOn, setSpeakOn] = useState(true);
  const [pstate, setPState] = useState<PState>({});
  const recRef = useRef<SpeechRec | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const scroll = () => setTimeout(() => scroller.current?.scrollTo({ top: 1e9, behavior: "smooth" }), 60);

  const sttSupported = useMemo(() => {
    if (typeof window === "undefined") return false;
    const w = window as unknown as { SpeechRecognition?: new () => SpeechRec; webkitSpeechRecognition?: new () => SpeechRec };
    return !!(w.SpeechRecognition || w.webkitSpeechRecognition);
  }, []);
  const ttsSupported = typeof window !== "undefined" && "speechSynthesis" in window;

  const speak = (text: string) => {
    if (!speakOn || !ttsSupported || !text) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(plainText(text).slice(0, 600));
      u.rate = 1.03;
      window.speechSynthesis.speak(u);
    } catch { /* ignore */ }
  };

  const send = async (text: string) => {
    const q = text.trim();
    if (!q || busy) return;
    const history = [...msgs, { role: "user" as const, content: q }];
    setMsgs(history);
    setInput("");
    setInterim("");
    setBusy(true);
    scroll();
    try {
      const res = await fetch("/api/admin/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: history.map((m) => ({ role: m.role, content: m.content })) }),
      });
      const d = await res.json();
      const reply = d.text || d.error || "No response.";
      setMsgs((m) => [...m, { role: "assistant", content: reply, results: d.results, proposals: d.proposedActions }]);
      const spoken = (d.proposedActions?.length ? `${reply}. There ${d.proposedActions.length === 1 ? "is one action" : `are ${d.proposedActions.length} actions`} waiting for your approval below.` : reply);
      speak(spoken);
    } catch {
      setMsgs((m) => [...m, { role: "assistant", content: "Something went wrong reaching BIMZ AI." }]);
    } finally {
      setBusy(false);
      scroll();
    }
  };

  const startListening = () => {
    if (!sttSupported || listening) return;
    const w = window as unknown as { SpeechRecognition?: new () => SpeechRec; webkitSpeechRecognition?: new () => SpeechRec };
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) return;
    try { window.speechSynthesis?.cancel(); } catch { /* ignore */ }
    const rec = new Ctor();
    rec.lang = "en-US";
    rec.interimResults = true;
    rec.continuous = false;
    let final = "";
    rec.onresult = (e) => {
      let live = "";
      for (let i = 0; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) final += r[0].transcript;
        else live += r[0].transcript;
      }
      setInterim(live || final);
    };
    rec.onerror = () => { setListening(false); };
    rec.onend = () => {
      setListening(false);
      const text = final.trim();
      if (text) void send(text);
    };
    recRef.current = rec;
    setInterim("");
    setListening(true);
    rec.start();
  };
  const stopListening = () => { try { recRef.current?.stop(); } catch { /* ignore */ } };

  useEffect(() => () => { try { recRef.current?.stop(); } catch { /* ignore */ } }, []);

  const decide = async (p: Proposal, approve: boolean) => {
    if (!approve) { setPState((s) => ({ ...s, [p.id]: { status: "rejected" } })); return; }
    setPState((s) => ({ ...s, [p.id]: { status: "pending" } }));
    const res = await fetch("/api/admin/ai/execute", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ proposalId: p.id }),
    });
    const d = await res.json();
    setPState((s) => ({ ...s, [p.id]: { status: res.ok ? "approved" : "error", message: d.message || d.error } }));
    if (res.ok) speak(d.message || "Done.");
  };

  return (
    <div className="vc">
      <div className="vc-body" ref={scroller}>
        {msgs.length === 0 ? (
          <div className="vc-greet">
            <div className="vc-greet-ic"><HugeiconsIcon icon={SparklesIcon} size={26} strokeWidth={1.6} /></div>
            <p>Good to see you. {greeting}</p>
            <p className="adm-muted">Tap the mic and ask — e.g. &ldquo;what&rsquo;s low on stock?&rdquo; or &ldquo;run a 20% sale on all products.&rdquo; I can read and propose; anything that changes the store waits for your approval below.</p>
          </div>
        ) : (
          msgs.map((m, i) => (
            <div key={i} className={`vc-msg ${m.role}`}>
              {m.role === "assistant"
                ? <div className="vc-bubble md" dangerouslySetInnerHTML={{ __html: mdToHtml(m.content) }} />
                : <div className="vc-bubble">{m.content}</div>}
              {m.results?.length ? <div className="vc-results">{m.results.map((r, ri) => <ResultChip key={ri} result={r} />)}</div> : null}
              {m.proposals?.map((p) => (
                <ProposalCard key={p.id} proposal={p} state={pstate[p.id]} onDecide={decide} />
              ))}
            </div>
          ))
        )}
        {busy ? <div className="vc-msg assistant"><div className="vc-bubble muted">Thinking…</div></div> : null}
        {listening ? <div className="vc-msg user"><div className="vc-bubble live">{interim || "Listening…"}</div></div> : null}
      </div>

      <div className="vc-controls">
        {sttSupported ? (
          <button
            className={`vc-mic ${listening ? "on" : ""}`}
            onClick={listening ? stopListening : startListening}
            disabled={busy}
            aria-label={listening ? "Stop" : "Hold to talk"}
          >
            <HugeiconsIcon icon={Mic01Icon} size={28} strokeWidth={1.8} />
            <span>{listening ? "Stop" : "Tap to talk"}</span>
          </button>
        ) : (
          <p className="adm-note">Voice input isn&apos;t supported in this browser — type below instead (Chrome/Safari support the mic).</p>
        )}

        <form className="vc-type" onSubmit={(e) => { e.preventDefault(); send(input); }}>
          <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="…or type a question" disabled={busy} />
          <button type="submit" className="adm-btn" disabled={busy || !input.trim()}>Send</button>
        </form>

        {ttsSupported ? (
          <label className="vc-speak"><input type="checkbox" checked={speakOn} onChange={(e) => setSpeakOn(e.target.checked)} /> Speak replies</label>
        ) : null}
      </div>
    </div>
  );
}

function ResultChip({ result }: { result: ResultItem }) {
  const d = result.data;
  let label = result.tool;
  if (result.tool === "getInventory") label = `${(d.out as unknown[])?.length ?? 0} out · ${(d.low as unknown[])?.length ?? 0} low`;
  else if (result.tool === "getRevenue") label = `Revenue: ${d.currency ?? ""} ${Math.round(Number(d.netSales) || 0).toLocaleString()}`;
  else if (result.tool === "getTasks") label = `${(d.tasks as unknown[])?.length ?? 0} tasks`;
  else if (result.tool === "getOrdersInProgress") label = `${d.total ?? 0} in progress`;
  else if (result.tool === "findVariants") label = `${(d.variants as unknown[])?.length ?? 0} products`;
  else if (result.tool === "getPipelineSummary") return <a className="vc-chip" href="/admin/pipeline">Pipelines →</a>;
  else if (Array.isArray(d.items)) {
    const items = d.items as { title: string; href?: string | null }[];
    label = `${String(d.heading ?? "Results")}: ${String(d.count ?? items.length)}`;
    if (items.length === 1 && items[0].href) return <a className="vc-chip" href={items[0].href}>{label} →</a>;
  }
  return <span className="vc-chip">{label}</span>;
}

function ProposalCard({ proposal, state, onDecide }: { proposal: Proposal; state?: { status: string; message?: string }; onDecide: (p: Proposal, approve: boolean) => void }) {
  if (state?.status === "approved") return <div className="vc-proposal done"><HugeiconsIcon icon={CheckmarkCircle02Icon} size={16} strokeWidth={1.8} /> Done — {state.message}</div>;
  if (state?.status === "rejected") return <div className="vc-proposal rej">Rejected — no change made.</div>;
  if (state?.status === "error") return <div className="vc-proposal rej">Failed — {state.message}</div>;
  return (
    <div className="vc-proposal">
      <div className="vc-proposal-sum">{proposal.summary}</div>
      <div className="vc-proposal-acts">
        <button className="adm-btn" disabled={state?.status === "pending"} onClick={() => onDecide(proposal, true)}>{state?.status === "pending" ? "Applying…" : "Approve"}</button>
        <button className="adm-btn ghost" disabled={state?.status === "pending"} onClick={() => onDecide(proposal, false)}>Reject</button>
      </div>
    </div>
  );
}
