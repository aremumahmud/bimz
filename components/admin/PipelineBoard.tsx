"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { TRACKS, columnOf, stageIndex, type PipelineCard, type TrackKey } from "@/lib/pipeline";

/* Admin pipeline board: three tracks (consultations, aftercare visits, custom
   builds), cards moved between status columns by drag-and-drop or the
   "Move to…" menu (keyboard / touch). Moving into a column that can notify
   the client asks: move & email, move only, or cancel. */

type Pending = { card: PipelineCard; to: string };

export default function PipelineBoard({ cards: initial, tracks = ["consultation", "aftercare", "build", "shipping"] }: { cards: PipelineCard[]; tracks?: TrackKey[] }) {
  const [cards, setCards] = useState(initial);
  const [track, setTrack] = useState<TrackKey>(tracks[0]);
  const [ship, setShip] = useState({ carrier: "", tracking: "", eta: "" });
  // Deep link: /admin/pipeline?track=aftercare
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("track");
    if (t && (tracks as string[]).includes(t)) setTrack(t as TrackKey);
  }, []);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overCol, setOverCol] = useState<string | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ kind: "ok" | "warn" | "err"; text: string } | null>(null);

  const counts = useMemo(() => {
    const c: Record<TrackKey, number> = { consultation: 0, aftercare: 0, build: 0, shipping: 0 };
    for (const x of cards) if (!columnOf(x.track, x.status)?.closed && !(x.track === "shipping" && x.status === "delivered") && !(x.track === "build" && x.status === "produced")) c[x.track]++;
    return c;
  }, [cards]);

  const request = (card: PipelineCard, to: string) => {
    if (card.status === to) return;
    const col = columnOf(card.track, to);
    if (!col) return;
    // Shipping: forward moves always email the client (dispatch also asks for tracking); moving back is a quiet correction.
    const forward = stageIndex(card.track, to) > stageIndex(card.track, card.status);
    if (card.track === "shipping") {
      if (to === "dispatched" && forward) { setShip({ carrier: "", tracking: "", eta: "" }); setPending({ card, to }); return; }
      if (forward && card.email) { setPending({ card, to }); return; }
      void move(card, to, false);
      return;
    }
    if (col.email && card.email) setPending({ card, to });
    else void move(card, to, false);
  };

  const move = async (card: PipelineCard, to: string, notify: boolean) => {
    setPending(null);
    setBusy(true);
    const before = card.status;
    setCards((cs) => cs.map((c) => (c.id === card.id ? { ...c, status: to, ...(to === "dispatched" && ship.tracking ? { sub: `${ship.carrier || "Carrier"} · ${ship.tracking}` } : {}) } : c)));
    const res = await fetch("/api/admin/pipeline/move", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ track: card.track, id: card.id, status: to, notify, ...(card.track === "shipping" && to === "dispatched" ? ship : {}) }),
    }).catch(() => null);
    const d = res ? await res.json().catch(() => ({})) : {};
    setBusy(false);
    const label = columnOf(card.track, to)?.label ?? to;
    if (!res || !res.ok) {
      setCards((cs) => cs.map((c) => (c.id === card.id ? { ...c, status: before } : c)));
      setToast({ kind: "err", text: d.error || "Couldn't move the card. Please try again." });
      return;
    }
    if (d.trackUrl) setCards((cs) => cs.map((c) => (c.id === card.id ? { ...c, trackUrl: d.trackUrl } : c)));
    if (notify && d.emailed) setToast({ kind: "ok", text: `${card.name} moved to ${label} and emailed.` });
    else if (notify && d.emailError) setToast({ kind: "warn", text: `${card.name} moved to ${label}, but the email didn't send (${d.emailError}).` });
    else setToast({ kind: "ok", text: `${card.name} moved to ${label}.` });
  };

  const cols = TRACKS[track].columns;
  const inTrack = cards.filter((c) => c.track === track);

  return (
    <section className="adm-card adm-pipe" aria-labelledby="pipe-title">
      <div className="adm-pipe-head">
        <h2 id="pipe-title">Pipeline</h2>
        <div className="adm-pipe-tabs" role="tablist" aria-label="Pipeline tracks">
          {tracks.map((k) => (
            <button key={k} role="tab" aria-selected={track === k} className={track === k ? "on" : undefined} onClick={() => setTrack(k)}>
              {TRACKS[k].label} <span className="adm-pipe-count">{counts[k]}</span>
            </button>
          ))}
        </div>
      </div>
      <p className="adm-pipe-hint">Drag a card to another column, or use “Move to”. Where it helps, you can email the client as you move it.</p>

      <div className="adm-pipe-board">
        {cols.map((col) => {
          const list = inTrack.filter((c) => c.status === col.key);
          return (
            <div
              key={col.key}
              className={`adm-pipe-col${col.closed ? " closed" : ""}${overCol === col.key ? " over" : ""}`}
              onDragOver={(e) => { if (dragId) { e.preventDefault(); setOverCol(col.key); } }}
              onDragLeave={() => setOverCol((o) => (o === col.key ? null : o))}
              onDrop={(e) => {
                e.preventDefault();
                setOverCol(null);
                const card = cards.find((c) => c.id === dragId);
                setDragId(null);
                if (card) request(card, col.key);
              }}
            >
              <div className="adm-pipe-colhead">
                <b>{col.label}</b>
                <span>{list.length}</span>
                {col.email ? <em title="Moving a card here can email the client">✉</em> : null}
              </div>
              <ul>
                {list.map((c) => (
                  <li
                    key={c.id}
                    className={`adm-pipe-card${dragId === c.id ? " dragging" : ""}`}
                    draggable={!busy}
                    onDragStart={(e) => { setDragId(c.id); e.dataTransfer.effectAllowed = "move"; }}
                    onDragEnd={() => { setDragId(null); setOverCol(null); }}
                  >
                    <div className="adm-pipe-card-top">
                      <b>{c.name}</b>
                      {c.medical ? <span className="adm-pill pill-medical">Medical</span> : null}
                    </div>
                    <span className="adm-pipe-card-title">{c.title}</span>
                    <small>{c.sub}</small>
                    <div className="adm-pipe-card-foot">
                      <span className="adm-pipe-links">
                        <Link href={c.href}>Open →</Link>
                        {c.trackUrl ? <a href={c.trackUrl} target="_blank" rel="noreferrer">Client tracking ↗</a> : null}
                      </span>
                      <label>
                        <span className="adm-sr">Move {c.name} to</span>
                        <select value="" onChange={(e) => { if (e.target.value) request(c, e.target.value); }} disabled={busy}>
                          <option value="">Move to…</option>
                          {cols.filter((x) => x.key !== c.status).map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}
                        </select>
                      </label>
                    </div>
                  </li>
                ))}
                {list.length === 0 ? <li className="adm-pipe-empty">Nothing here</li> : null}
              </ul>
            </div>
          );
        })}
      </div>

      {toast ? (
        <p className={`adm-pipe-toast ${toast.kind}`} role="status">
          {toast.text}
          <button type="button" onClick={() => setToast(null)} aria-label="Dismiss">×</button>
        </p>
      ) : null}

      {pending ? (
        <div className="adm-pipe-modal" role="dialog" aria-modal="true" aria-labelledby="pipe-confirm">
          <button className="adm-pipe-veil" aria-label="Cancel" onClick={() => setPending(null)} />
          <div className="adm-pipe-dialog">
            <h3 id="pipe-confirm">Move {pending.card.name} to “{columnOf(pending.card.track, pending.to)?.label}”?</h3>
            {pending.card.track === "shipping" && pending.to === "dispatched" ? (
              <div className="adm-pipe-ship">
                <label><span>Carrier</span><input value={ship.carrier} onChange={(e) => setShip({ ...ship, carrier: e.target.value })} placeholder="UPS, USPS, FedEx, DHL…" /></label>
                <label><span>Tracking number</span><input value={ship.tracking} onChange={(e) => setShip({ ...ship, tracking: e.target.value })} placeholder="Tracking number" /></label>
                <label><span>Estimated delivery (optional)</span><input type="date" value={ship.eta} onChange={(e) => setShip({ ...ship, eta: e.target.value })} /></label>
              </div>
            ) : null}
            <p>
              {pending.card.email
                ? <>{pending.card.track === "shipping" ? "We'll" : "You can"} email {pending.card.name.split(" ")[0]} ({pending.card.email}){pending.card.track === "shipping" ? " with their tracking link." : " to let them know."}</>
                : <>There&apos;s no email on file for this client, so they won&apos;t be notified.</>}
            </p>
            <div className="adm-pipe-dialog-actions">
              <button
                type="button"
                className="adm-btn"
                disabled={pending.card.track === "shipping" && pending.to === "dispatched" && !ship.tracking.trim()}
                onClick={() => move(pending.card, pending.to, Boolean(pending.card.email))}
              >
                {pending.card.email ? "Move & email" : "Move"}
              </button>
              <button type="button" className="adm-btn ghost" onClick={() => move(pending.card, pending.to, false)}>Move without email</button>
              <button type="button" className="adm-pipe-cancel" onClick={() => setPending(null)}>Cancel</button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
