"use client";

import { useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { SparklesIcon, PackageIcon } from "@hugeicons/core-free-icons";
import RichText from "./RichText";
import { useProductIndex, type IndexProduct } from "@/lib/useProductIndex";
import { formatPrice } from "@/lib/format";
import { buildNewsletterHtml } from "@/lib/email/template";

// Email-safe product card (tables + inline styles).
function productCardHtml(p: IndexProduct, origin: string): string {
  const url = `${origin}/product/${p.slug}`;
  const price = p.price != null ? formatPrice(p.price, p.currency) : "By consultation";
  return `<table role="presentation" width="100%" style="border-collapse:collapse;margin:14px 0;background:#faf8fc;border:1px solid #ece7f3;border-radius:12px;overflow:hidden"><tr><td width="132" valign="top" style="padding:0">${p.image ? `<a href="${url}"><img src="${p.image}" width="132" style="display:block;width:132px;height:160px;object-fit:cover" alt=""></a>` : ""}</td><td valign="top" style="padding:16px 18px;font-family:Georgia,serif"><div style="font-size:16px;color:#241f2c;margin-bottom:5px">${p.name}</div><div style="font-size:14px;color:#7a55d6;font-weight:bold;margin-bottom:12px">${price}</div><a href="${url}" style="display:inline-block;background:#7a55d6;color:#ffffff;text-decoration:none;font-size:13px;font-weight:bold;padding:9px 18px;border-radius:999px">View piece</a></td></tr></table>`;
}

export default function NewsletterComposer({ audience, emailReady }: { audience: number; emailReady: boolean }) {
  const [topic, setTopic] = useState("");
  const [tone, setTone] = useState("Warm & personal");
  const [drafting, setDrafting] = useState(false);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [preview, setPreview] = useState("");
  const [sending, setSending] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [picker, setPicker] = useState(false);
  const [pq, setPq] = useState("");
  const [showPreview, setShowPreview] = useState(false);
  const [added, setAdded] = useState<IndexProduct[]>([]);
  const products = useProductIndex();

  const addProduct = (p: IndexProduct) => {
    setAdded((list) => (list.some((x) => x.slug === p.slug) ? list : [...list, p]));
    setPicker(false);
    setPq("");
  };
  const removeProduct = (slug: string) => setAdded((list) => list.filter((p) => p.slug !== slug));

  // Final email body = written content + featured product cards.
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const productsHtml = added.length
    ? `<h2 style="font-size:17px;font-weight:500;margin:22px 0 4px">Featured pieces</h2>` + added.map((p) => productCardHtml(p, origin)).join("")
    : "";
  const fullBody = body + productsHtml;

  const matches = (pq.trim()
    ? products.filter((p) => `${p.name} ${p.meta ?? ""}`.toLowerCase().includes(pq.trim().toLowerCase()))
    : products
  ).filter((p) => !added.some((a) => a.slug === p.slug)).slice(0, 8);

  const draft = async () => {
    if (!topic.trim()) return;
    setDrafting(true);
    setErr(null);
    const res = await fetch("/api/admin/newsletter/draft", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ topic, tone }),
    });
    const d = await res.json();
    setDrafting(false);
    if (d.error) return setErr(d.error);
    setSubject(d.subject || "");
    setBody(d.html || "");
    setPreview(d.preview || "");
  };

  const send = async () => {
    if (!subject.trim() || !fullBody.trim()) return setErr("Add a subject and body first.");
    if (!confirm(`Send "${subject}" to ${audience} subscriber${audience === 1 ? "" : "s"}?`)) return;
    setSending(true);
    setErr(null);
    setMsg(null);
    const res = await fetch("/api/admin/newsletter/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subject, html: fullBody }),
    });
    const d = await res.json();
    setSending(false);
    if (d.error) return setErr(d.error);
    setMsg(d.failed ? `Sent to ${d.sent} of ${d.audience} subscribers — ${d.failed} failed${d.error ? ` (${d.error})` : ""}.` : `Sent to ${d.sent} of ${d.audience} subscribers. Ask them to check Promotions or Spam the first time.`);
  };

  return (
    <div className="adm-card">
      <h2>Compose a newsletter</h2>

      <div className="nl-ai">
        <div className="nl-ai-head"><HugeiconsIcon icon={SparklesIcon} size={16} strokeWidth={1.7} /> Draft with BIMZ AI</div>
        <div className="adm-dispatch">
          <input placeholder="What's it about? e.g. new autumn colours + a studio event" value={topic} onChange={(e) => setTopic(e.target.value)} style={{ flex: 1, minWidth: 240 }} />
          <select value={tone} onChange={(e) => setTone(e.target.value)}>
            <option>Warm & personal</option>
            <option>Celebratory</option>
            <option>Educational</option>
            <option>Exclusive / VIP</option>
          </select>
          <button className="adm-btn" type="button" onClick={draft} disabled={drafting || !topic.trim()}>{drafting ? "Drafting…" : "Draft"}</button>
        </div>
      </div>

      <div className="adm-form" style={{ maxWidth: "none", marginTop: 16 }}>
        <label>Subject<input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Subject line" /></label>
        {preview ? <p className="adm-note">Preheader: {preview}</p> : null}
        <div className="nl-body-head">
          <span>Body</span>
          <button type="button" className="adm-btn ghost nl-add-product" onClick={() => setPicker((v) => !v)}>
            <HugeiconsIcon icon={PackageIcon} size={15} strokeWidth={1.7} /> Add product
          </button>
        </div>
        {picker ? (
          <div className="nl-picker">
            <input placeholder="Search products…" value={pq} onChange={(e) => setPq(e.target.value)} autoFocus />
            <div className="nl-picker-list">
              {matches.length === 0 ? <p className="adm-empty">No products.</p> : matches.map((p) => (
                <button type="button" key={p.slug} className="nl-picker-item" onClick={() => addProduct(p)}>
                  {p.image ? <img src={p.image} alt="" /> : <span className="nl-picker-ph" />}
                  <span className="nl-picker-tx"><b>{p.name}</b><span>{p.price != null ? formatPrice(p.price, p.currency) : "By consultation"}</span></span>
                </button>
              ))}
            </div>
          </div>
        ) : null}
        <RichText value={body} onChange={setBody} hidePreview placeholder="Write your newsletter, or draft it with AI above…" />

        {added.length ? (
          <div className="nl-added">
            <span className="nl-added-label">Featured products ({added.length})</span>
            <div className="nl-added-list">
              {added.map((p) => (
                <span className="nl-added-chip" key={p.slug}>
                  {p.image ? <img src={p.image} alt="" /> : null}
                  <span>{p.name}</span>
                  <button type="button" onClick={() => removeProduct(p.slug)} aria-label={`Remove ${p.name}`}>✕</button>
                </span>
              ))}
            </div>
          </div>
        ) : null}
      </div>

      {err ? <p className="authx-error">{err}</p> : null}
      {msg ? <p className="adm-saved">{msg}</p> : null}
      {!emailReady ? <p className="adm-note">Sending is disabled until <code>RESEND_API_KEY</code> + a verified domain are configured.</p> : null}

      <div className="adm-actions" style={{ marginTop: 14 }}>
        <button className="adm-btn ghost" type="button" onClick={() => setShowPreview(true)} disabled={!subject.trim() && !fullBody.trim()}>
          Preview email
        </button>
        <button className="adm-btn" type="button" onClick={send} disabled={sending || !emailReady || audience === 0}>
          {sending ? "Sending…" : `Send to ${audience} subscriber${audience === 1 ? "" : "s"}`}
        </button>
      </div>

      {showPreview ? (
        <div className="rte-modal" role="dialog" aria-modal="true" onClick={() => setShowPreview(false)}>
          <div className="nl-preview-panel" onClick={(e) => e.stopPropagation()}>
            <div className="rte-modal-head">
              <span>Email preview</span>
              <button type="button" onClick={() => setShowPreview(false)} aria-label="Close">✕</button>
            </div>
            <div className="nl-preview-meta">
              <div><b>From</b> Bimz Hair &lt;hello@bimzhair.com&gt;</div>
              <div><b>Subject</b> {subject || <em style={{ color: "#b3aac0" }}>No subject</em>}</div>
            </div>
            <div className="nl-preview-scroll">
              <div className="nl-preview-email" dangerouslySetInnerHTML={{ __html: buildNewsletterHtml(subject || "Your subject here", fullBody || "<p style='color:#b3aac0'>Your newsletter body will appear here.</p>") }} />
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
