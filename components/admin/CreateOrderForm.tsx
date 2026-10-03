"use client";

import { useState } from "react";

type Line = { title: string; price: string; quantity: string };

export default function CreateOrderForm() {
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const [lines, setLines] = useState<Line[]>([{ title: "", price: "", quantity: "1" }]);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ invoiceUrl?: string; name?: string; invited?: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const setLine = (i: number, k: keyof Line, v: string) =>
    setLines((ls) => ls.map((l, j) => (j === i ? { ...l, [k]: v } : l)));
  const addLine = () => setLines((ls) => [...ls, { title: "", price: "", quantity: "1" }]);
  const removeLine = (i: number) => setLines((ls) => (ls.length > 1 ? ls.filter((_, j) => j !== i) : ls));

  const total = lines.reduce((n, l) => n + (Number(l.price) || 0) * (Number(l.quantity) || 1), 0);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setResult(null);
    const res = await fetch("/api/admin/orders/create", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email,
        name,
        note,
        lines: lines.map((l) => ({ title: l.title, price: Number(l.price), quantity: Number(l.quantity) || 1 })),
      }),
    });
    const d = await res.json();
    setBusy(false);
    if (res.ok) setResult(d);
    else setError(d.error || "Couldn't create the order.");
  };

  if (result) {
    return (
      <div className="adm-card prep-done" style={{ textAlign: "center" }}>
        <div className="prep-done-ic">✓</div>
        <h2>Order {result.name} created</h2>
        <p>The customer has been emailed a secure payment link{result.invited ? " and an invitation to set up their account" : ""}.</p>
        {result.invoiceUrl ? (
          <p><a className="adm-link" href={result.invoiceUrl} target="_blank" rel="noreferrer">Open invoice ↗</a></p>
        ) : null}
        <div className="adm-actions" style={{ justifyContent: "center" }}>
          <button className="adm-btn ghost" onClick={() => { setResult(null); setEmail(""); setName(""); setNote(""); setLines([{ title: "", price: "", quantity: "1" }]); }}>Create another</button>
        </div>
      </div>
    );
  }

  return (
    <form className="adm-card" onSubmit={submit}>
      <div className="adm-form adm-form-grid">
        <label>Customer email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="customer@email.com" /></label>
        <label>Customer name<input value={name} onChange={(e) => setName(e.target.value)} placeholder="Optional" /></label>
      </div>

      <h3 style={{ margin: "18px 0 8px" }}>Line items</h3>
      <div className="adm-lines">
        {lines.map((l, i) => (
          <div className="adm-line" key={i}>
            <input className="adm-line-title" placeholder="Item description" value={l.title} onChange={(e) => setLine(i, "title", e.target.value)} required />
            <input className="adm-line-price" type="number" min="0" step="0.01" placeholder="Price" value={l.price} onChange={(e) => setLine(i, "price", e.target.value)} required />
            <input className="adm-line-qty" type="number" min="1" step="1" value={l.quantity} onChange={(e) => setLine(i, "quantity", e.target.value)} />
            <button type="button" className="adm-line-rm" onClick={() => removeLine(i)} aria-label="Remove line">×</button>
          </div>
        ))}
      </div>
      <button type="button" className="adm-btn ghost" onClick={addLine}>+ Add line</button>

      <label className="adm-note-field" style={{ display: "block", marginTop: 16 }}>Order note (optional)
        <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} />
      </label>

      <div className="adm-order-total">Total: <b>{total.toFixed(2)}</b></div>
      {error ? <p className="prep-err">{error}</p> : null}
      <div className="adm-actions">
        <button className="adm-btn" type="submit" disabled={busy}>{busy ? "Creating…" : "Create order & email customer"}</button>
      </div>
    </form>
  );
}
