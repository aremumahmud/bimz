"use client";

import { useEffect, useRef, useState } from "react";

type Line = { kind: "catalogue" | "custom"; variantId?: string; title: string; price: string; quantity: string; currency?: string };
type Pick = {
  productId: string;
  productTitle: string;
  image: string | null;
  variantId: string;
  variantTitle: string;
  price: string;
  currency: string;
  sku: string | null;
  available: number | null;
};

export default function CreateOrderForm() {
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const [lines, setLines] = useState<Line[]>([]);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ invoiceUrl?: string; name?: string; invited?: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Product search
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Pick[]>([]);
  const [searching, setSearching] = useState(false);
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) { setResults([]); return; }
    setSearching(true);
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/admin/products/search?q=${encodeURIComponent(q)}`);
        const d = await res.json();
        setResults(d.variants ?? []);
        setOpen(true);
      } finally {
        setSearching(false);
      }
    }, 280);
    return () => clearTimeout(t);
  }, [query]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => { if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  const addPick = (p: Pick) => {
    const label = p.variantTitle && p.variantTitle !== "Default Title" ? `${p.productTitle} · ${p.variantTitle}` : p.productTitle;
    setLines((ls) => {
      const existing = ls.findIndex((l) => l.variantId === p.variantId);
      if (existing >= 0) {
        return ls.map((l, i) => (i === existing ? { ...l, quantity: String((Number(l.quantity) || 1) + 1) } : l));
      }
      return [...ls, { kind: "catalogue", variantId: p.variantId, title: label, price: p.price, quantity: "1", currency: p.currency }];
    });
    setQuery("");
    setResults([]);
    setOpen(false);
  };

  const addCustom = () => setLines((ls) => [...ls, { kind: "custom", title: "", price: "", quantity: "1" }]);
  const setLine = (i: number, k: keyof Line, v: string) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, [k]: v } : l)));
  const removeLine = (i: number) => setLines((ls) => ls.filter((_, j) => j !== i));

  const total = lines.reduce((n, l) => n + (Number(l.price) || 0) * (Number(l.quantity) || 1), 0);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lines.length === 0) { setError("Add at least one product or custom line."); return; }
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
        lines: lines.map((l) => ({ variantId: l.variantId, title: l.title, price: Number(l.price), quantity: Number(l.quantity) || 1 })),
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
          <button className="adm-btn ghost" onClick={() => { setResult(null); setEmail(""); setName(""); setNote(""); setLines([]); }}>Create another</button>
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

      <h3 style={{ margin: "18px 0 8px" }}>Products</h3>
      <div className="adm-prodsearch" ref={boxRef}>
        <input
          className="adm-prodsearch-in"
          placeholder="Search your catalogue by name…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => results.length && setOpen(true)}
        />
        {open && (searching || results.length > 0) ? (
          <div className="adm-prodsearch-results">
            {searching ? <div className="adm-prodsearch-empty">Searching…</div> : null}
            {!searching && results.length === 0 ? <div className="adm-prodsearch-empty">No matches.</div> : null}
            {results.map((p) => (
              <button type="button" key={p.variantId} className="adm-prodsearch-row" onClick={() => addPick(p)}>
                {p.image ? <img src={p.image} alt="" /> : <span className="adm-prodsearch-noimg" />}
                <span className="adm-prodsearch-name">
                  {p.productTitle}
                  {p.variantTitle && p.variantTitle !== "Default Title" ? <em> · {p.variantTitle}</em> : null}
                  {p.available != null ? <small>{p.available} in stock</small> : null}
                </span>
                <span className="adm-prodsearch-price">{p.currency} {Number(p.price).toFixed(2)}</span>
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {lines.length > 0 ? (
        <div className="adm-lines" style={{ marginTop: 12 }}>
          {lines.map((l, i) => (
            <div className="adm-line" key={i}>
              {l.kind === "catalogue" ? (
                <span className="adm-line-fixed">{l.title}</span>
              ) : (
                <input className="adm-line-title" placeholder="Custom item description" value={l.title} onChange={(e) => setLine(i, "title", e.target.value)} required />
              )}
              <input
                className="adm-line-price"
                type="number"
                min="0"
                step="0.01"
                placeholder="Price"
                value={l.price}
                onChange={(e) => setLine(i, "price", e.target.value)}
                readOnly={l.kind === "catalogue"}
                title={l.kind === "catalogue" ? "Catalogue price (set in Shopify)" : undefined}
                required
              />
              <input className="adm-line-qty" type="number" min="1" step="1" value={l.quantity} onChange={(e) => setLine(i, "quantity", e.target.value)} />
              <button type="button" className="adm-line-rm" onClick={() => removeLine(i)} aria-label="Remove line">×</button>
            </div>
          ))}
        </div>
      ) : (
        <p className="adm-empty" style={{ marginTop: 10 }}>No items yet. Search above to add products, or add a custom line.</p>
      )}

      <button type="button" className="adm-btn ghost" onClick={addCustom} style={{ marginTop: 10 }}>+ Add custom line</button>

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
