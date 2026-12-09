"use client";

import { useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { BubbleChatIcon, Cancel01Icon, ArrowDown01Icon, SentIcon, Delete02Icon, PlusSignIcon } from "@hugeicons/core-free-icons";

type Faq = { q: string; a: string };
type Config = { enabled: boolean; greeting: string; tone: string; knowledge: string; faqs: Faq[] };
type Defaults = { tone: string; greeting: string; knowledge: string; faqs: Faq[] };

const TONE_PRESETS: { label: string; value: string }[] = [
  { label: "Warm & personal", value: "Warm, calm, personal and reassuring — like Bimz herself. Friendly and concise, never pushy. Be especially gentle on medical / hair-loss topics. Invite a free consultation when it helps." },
  { label: "Friendly & upbeat", value: "Bright, friendly and encouraging. Keep it upbeat and positive, with a little warmth and personality. Short, helpful answers that make people smile." },
  { label: "Calm & professional", value: "Polished, calm and professional. Clear, precise and respectful. Reassuring and knowledgeable without being stiff." },
  { label: "Playful & chic", value: "Chic, playful and a touch glamorous. Confident and stylish, with warmth. Keep it light and fun while still being genuinely helpful." },
];

export default function ChatbotSettings({ config, defaults }: { config: Config; defaults: Defaults }) {
  const [enabled, setEnabled] = useState(config.enabled);
  const [greeting, setGreeting] = useState(config.greeting);
  const [tone, setTone] = useState(config.tone);
  const [knowledge, setKnowledge] = useState(config.knowledge);
  const [faqs, setFaqs] = useState<Faq[]>(config.faqs);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [pvTab, setPvTab] = useState<"faq" | "chat">("faq");
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const save = async () => {
    setBusy(true);
    setSaved(false);
    await fetch("/api/admin/chatbot", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled, greeting, tone, knowledge, faqs: faqs.filter((f) => f.q.trim() && f.a.trim()) }),
    });
    setBusy(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  const setFaq = (i: number, k: keyof Faq, v: string) => setFaqs((l) => l.map((f, j) => (j === i ? { ...f, [k]: v } : f)));
  const addFaq = () => setFaqs((l) => [...l, { q: "", a: "" }]);
  const removeFaq = (i: number) => setFaqs((l) => l.filter((_, j) => j !== i));
  const activePreset = TONE_PRESETS.find((p) => p.value === tone)?.label;

  return (
    <div className="cbs">
      {/* ── Editor ── */}
      <div className="cbs-main">
        <div className="adm-card">
          <div className="cbs-row">
            <div>
              <h2 style={{ margin: 0 }}>Visibility</h2>
              <p className="adm-note" style={{ margin: "4px 0 0" }}>Show the chat bubble on the website.</p>
            </div>
            <button type="button" role="switch" aria-checked={enabled} className={`cbs-switch${enabled ? " on" : ""}`} onClick={() => setEnabled((v) => !v)}>
              <span />
            </button>
          </div>
        </div>

        <div className="adm-card">
          <h2>Greeting</h2>
          <p className="adm-note">The first message visitors see.</p>
          <input className="cbs-input" value={greeting} onChange={(e) => setGreeting(e.target.value)} />
        </div>

        <div className="adm-card">
          <div className="cbs-row">
            <h2 style={{ margin: 0 }}>Tone &amp; personality</h2>
            {tone !== defaults.tone ? <button type="button" className="cbs-reset" onClick={() => setTone(defaults.tone)}>Reset</button> : null}
          </div>
          <div className="cbs-presets">
            {TONE_PRESETS.map((p) => (
              <button type="button" key={p.label} className={`cbs-chip${activePreset === p.label ? " on" : ""}`} onClick={() => setTone(p.value)}>{p.label}</button>
            ))}
          </div>
          <textarea className="cbs-textarea" rows={3} value={tone} onChange={(e) => setTone(e.target.value)} placeholder="Describe how the assistant should sound…" />
        </div>

        <div className="adm-card">
          <div className="cbs-row">
            <div><h2 style={{ margin: 0 }}>Studio notes</h2><p className="adm-note" style={{ margin: "4px 0 0" }}>The bot already knows the whole site — services, booking, the builder and quotes, My Bimz, forms, insurance, shipping and returns — and stays up to date automatically. Add only what&apos;s current here: hours, closures, offers, news. These notes win if they disagree with the site.</p></div>
            <div className="cbs-head-actions">
              <span className="cbs-count">{knowledge.length.toLocaleString()} chars</span>
              {knowledge !== defaults.knowledge ? <button type="button" className="cbs-reset" onClick={() => setKnowledge(defaults.knowledge)}>Clear to template</button> : null}
            </div>
          </div>
          <textarea className="cbs-textarea cbs-mono" rows={16} value={knowledge} onChange={(e) => setKnowledge(e.target.value)} />
        </div>

        <div className="adm-card">
          <div className="cbs-row">
            <h2 style={{ margin: 0 }}>FAQ <small>{faqs.length}</small></h2>
            <button type="button" className="adm-btn ghost cbs-add" onClick={addFaq}><HugeiconsIcon icon={PlusSignIcon} size={14} strokeWidth={2.4} /> Add</button>
          </div>
          <div className="cbs-faqs">
            {faqs.length === 0 ? <p className="adm-empty">No FAQs yet — add one.</p> : faqs.map((f, i) => (
              <div className="cbs-faq" key={i}>
                <span className="cbs-faq-n">{i + 1}</span>
                <div className="cbs-faq-fields">
                  <input placeholder="Question" value={f.q} onChange={(e) => setFaq(i, "q", e.target.value)} />
                  <textarea placeholder="Answer" rows={2} value={f.a} onChange={(e) => setFaq(i, "a", e.target.value)} />
                </div>
                <button type="button" className="cbs-faq-del" onClick={() => removeFaq(i)} aria-label="Remove"><HugeiconsIcon icon={Delete02Icon} size={15} strokeWidth={1.7} /></button>
              </div>
            ))}
          </div>
        </div>

        <div className="cbs-savebar">
          <button type="button" className="adm-btn" onClick={save} disabled={busy}>{busy ? "Saving…" : "Save changes"}</button>
          {saved ? <span className="adm-saved">Saved ✓ — live on the site</span> : <span className="cbs-savehint">Changes go live right away.</span>}
        </div>
      </div>

      {/* ── Live preview ── */}
      <aside className="cbs-side">
        <div className="cbs-pv-label">Live preview {!enabled ? <em>· hidden on site</em> : null}</div>
        <div className={`cbs-pv${!enabled ? " off" : ""}`}>
          <div className="cbs-pv-head">
            <div className="cw-head-tx"><b>Bimz Hair</b><span>We&apos;re here to help</span></div>
            <span className="cbs-pv-x"><HugeiconsIcon icon={Cancel01Icon} size={16} strokeWidth={1.9} /></span>
          </div>
          <div className="cbs-pv-tabs">
            <button className={pvTab === "faq" ? "on" : ""} onClick={() => setPvTab("faq")}>FAQ</button>
            <button className={pvTab === "chat" ? "on" : ""} onClick={() => setPvTab("chat")}>Ask BIMZ</button>
          </div>
          <div className="cbs-pv-body">
            {pvTab === "faq" ? (
              <div className="cw-faqs">
                {faqs.filter((f) => f.q.trim()).map((f, i) => (
                  <div className={`cw-faq${openFaq === i ? " open" : ""}`} key={i}>
                    <button className="cw-faq-q" onClick={() => setOpenFaq(openFaq === i ? null : i)}>{f.q}<HugeiconsIcon icon={ArrowDown01Icon} size={16} strokeWidth={2} /></button>
                    {openFaq === i ? <p className="cw-faq-a">{f.a}</p> : null}
                  </div>
                ))}
                {faqs.filter((f) => f.q.trim()).length === 0 ? <p className="adm-empty" style={{ fontSize: 13 }}>Your FAQs appear here.</p> : null}
              </div>
            ) : (
              <div className="cw-chat">
                <div className="cw-msg assistant"><div className="cw-bubble">{greeting || "Your greeting appears here."}</div></div>
                <div className="cw-msg user"><div className="cw-bubble">Where are you located?</div></div>
                <div className="cw-msg assistant"><div className="cw-bubble muted">The assistant answers using your tone &amp; knowledge…</div></div>
              </div>
            )}
          </div>
          <div className="cbs-pv-bar">
            <span>Type your question…</span>
            <span className="cbs-pv-send"><HugeiconsIcon icon={SentIcon} size={16} strokeWidth={1.8} /></span>
          </div>
        </div>
        <div className="cbs-pv-fab"><HugeiconsIcon icon={BubbleChatIcon} size={22} strokeWidth={1.8} /></div>
      </aside>
    </div>
  );
}
