"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

/* Accept / decline / ask a question, on the client's quote page. */
type State = "open" | "accepted" | "declined" | "expired" | "closed";

export default function QuoteRespond({ code, state }: { code: string; state: State }) {
  const router = useRouter();
  const [mode, setMode] = useState<null | "decline" | "question">(state === "expired" ? "question" : null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const send = async (action: "accept" | "decline" | "question") => {
    setBusy(true);
    setErr(null);
    try {
      const res = await fetch("/api/quote", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code, action, message: msg }) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) return setErr(d.error || "Something went wrong. Please try again.");
      if (action === "question") {
        setSent(true);
        setMsg("");
        setMode(null);
      } else router.refresh();
    } catch {
      setErr("Network problem — please try again.");
    } finally {
      setBusy(false);
    }
  };

  if (state === "accepted" || state === "declined" || state === "closed") return null;

  return (
    <div className="qt-act">
      {sent ? <p className="qt-ok" role="status">Thanks — your question is with the team. We&apos;ll reply by email.</p> : null}
      {err ? <p className="qt-err" role="alert">{err}</p> : null}

      {state === "open" && mode === null ? (
        <div className="qt-btns">
          <button type="button" className="trk-btn" disabled={busy} onClick={() => send("accept")}>{busy ? "Saving…" : "Accept quote"}</button>
          <button type="button" className="qt-ghost" disabled={busy} onClick={() => { setMode("question"); setSent(false); }}>Ask a question</button>
          <button type="button" className="qt-link" disabled={busy} onClick={() => setMode("decline")}>Decline</button>
        </div>
      ) : null}

      {state === "expired" && !sent ? <p className="qt-note">This quote has expired. Ask us below and we&apos;ll send you a fresh one.</p> : null}

      {mode ? (
        <div className="qt-form">
          <label>
            <span>{mode === "decline" ? "Would you tell us why? (optional)" : "Your question"}</span>
            <textarea rows={3} maxLength={1000} value={msg} onChange={(e) => setMsg(e.target.value)} placeholder={mode === "decline" ? "e.g. Over my budget, timing doesn't work…" : "Ask about the price, timing, materials…"} />
          </label>
          <div className="qt-btns">
            <button type="button" className="trk-btn" disabled={busy || (mode === "question" && !msg.trim())} onClick={() => send(mode)}>
              {busy ? "Sending…" : mode === "decline" ? "Decline quote" : "Send question"}
            </button>
            {state === "open" ? <button type="button" className="qt-ghost" disabled={busy} onClick={() => { setMode(null); setErr(null); }}>Back</button> : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
