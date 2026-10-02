"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { SparklesIcon, SentIcon, ArrowRight01Icon } from "@hugeicons/core-free-icons";

type Msg = { role: "user" | "assistant"; content: string };

export default function AssistantPanel({ greeting }: { greeting: string }) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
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
        body: JSON.stringify({ messages: next }),
      });
      const data = await res.json();
      setMsgs((m) => [...m, { role: "assistant", content: data.text || data.error || "No response." }]);
    } catch {
      setMsgs((m) => [...m, { role: "assistant", content: "Something went wrong reaching BIMZ AI." }]);
    } finally {
      setBusy(false);
      setTimeout(() => scroller.current?.scrollTo({ top: 1e9 }), 50);
    }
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
            <div key={i} className={`adm-ai-msg ${m.role}`}>
              {m.content}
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
