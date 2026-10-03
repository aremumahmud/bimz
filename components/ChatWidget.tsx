"use client";

import { useEffect, useRef, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { BubbleChatIcon, Cancel01Icon, SentIcon, ArrowDown01Icon } from "@hugeicons/core-free-icons";
import { mdToHtml } from "@/lib/markdown";

type Faq = { q: string; a: string };
type Msg = { role: "user" | "assistant"; content: string };

export default function ChatWidget() {
  const [config, setConfig] = useState<{ enabled: boolean; greeting: string; faqs: Faq[] } | null>(null);
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"faq" | "chat">("faq");
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/api/chat/config").then((r) => r.json()).then(setConfig).catch(() => setConfig({ enabled: false, greeting: "", faqs: [] }));
  }, []);

  const scroll = () => setTimeout(() => scroller.current?.scrollTo({ top: 1e9, behavior: "smooth" }), 50);

  const send = async (text: string) => {
    const q = text.trim();
    if (!q || busy) return;
    const next = [...msgs, { role: "user" as const, content: q }];
    setMsgs(next);
    setInput("");
    setBusy(true);
    setTab("chat");
    scroll();
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next }),
      });
      const d = await res.json();
      setMsgs((m) => [...m, { role: "assistant", content: d.reply || "Sorry, I didn't catch that." }]);
    } catch {
      setMsgs((m) => [...m, { role: "assistant", content: "Something went wrong — please email hello@bimzhair.com." }]);
    } finally {
      setBusy(false);
      scroll();
    }
  };

  if (!config?.enabled) return null;

  return (
    <>
      <button className={`cw-fab${open ? " hidden" : ""}`} onClick={() => setOpen(true)} aria-label="Ask Bimz">
        <HugeiconsIcon icon={BubbleChatIcon} size={20} strokeWidth={1.9} />
        <span>Ask Bimz</span>
      </button>

      {open ? (
        <div className="cw-panel" role="dialog" aria-label="Bimz Hair chat">
          <div className="cw-head">
            <div className="cw-head-tx"><b>Bimz Hair</b><span>We&apos;re here to help</span></div>
            <button onClick={() => setOpen(false)} aria-label="Close chat"><HugeiconsIcon icon={Cancel01Icon} size={18} strokeWidth={1.9} /></button>
          </div>

          <div className="cw-tabs">
            <button className={tab === "faq" ? "on" : ""} onClick={() => setTab("faq")}>FAQ</button>
            <button className={tab === "chat" ? "on" : ""} onClick={() => setTab("chat")}>Ask BIMZ</button>
          </div>

          <div className="cw-body" ref={scroller}>
            {tab === "faq" ? (
              <div className="cw-faqs">
                {config.faqs.map((f, i) => (
                  <div className={`cw-faq${openFaq === i ? " open" : ""}`} key={i}>
                    <button className="cw-faq-q" onClick={() => setOpenFaq(openFaq === i ? null : i)}>
                      {f.q}
                      <HugeiconsIcon icon={ArrowDown01Icon} size={16} strokeWidth={2} />
                    </button>
                    {openFaq === i ? <p className="cw-faq-a">{f.a}</p> : null}
                  </div>
                ))}
                <button className="cw-faq-ask" onClick={() => setTab("chat")}>Didn&apos;t find it? Ask our assistant →</button>
              </div>
            ) : (
              <div className="cw-chat">
                <div className="cw-msg assistant"><div className="cw-bubble">{config.greeting}</div></div>
                {msgs.map((m, i) => (
                  <div key={i} className={`cw-msg ${m.role}`}>
                    {m.role === "assistant"
                      ? <div className="cw-bubble md" dangerouslySetInnerHTML={{ __html: mdToHtml(m.content) }} />
                      : <div className="cw-bubble">{m.content}</div>}
                  </div>
                ))}
                {busy ? <div className="cw-msg assistant"><div className="cw-bubble muted">Typing…</div></div> : null}
              </div>
            )}
          </div>

          {tab === "chat" ? (
            <>
              <div className="cw-contactbar">
                <span>Need a person?</span>
                <a href="tel:+18323599658">📞 Call</a>
                <a href="mailto:hello@bimzhair.com">✉ Email</a>
              </div>
              <form className="cw-bar" onSubmit={(e) => { e.preventDefault(); send(input); }}>
                <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Type your question…" disabled={busy} />
                <button type="submit" disabled={busy || !input.trim()} aria-label="Send"><HugeiconsIcon icon={SentIcon} size={18} strokeWidth={1.8} /></button>
              </form>
            </>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
