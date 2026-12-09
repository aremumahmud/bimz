"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

/* Staff: the one next step for an order, with a plain explanation.
   Payment and supplier/quality steps post to /api/admin/journey; shipping
   steps go through the pipeline move (same emails + tracking links as the
   Shipping board). Custom builds point back to their build request. */

type Kind = "consultation" | "custom" | "shop";
type Note = { tone: "ok" | "err"; text: string } | null;

const SHIP_NEXT: Record<string, { to: string; label: string; lede: string }> = {
  dispatched: { to: "in_transit", label: "Mark in transit", lede: "Dispatched. Update it as the parcel moves — the client gets an email at each step." },
  in_transit: { to: "out_for_delivery", label: "Mark out for delivery", lede: "In transit with the carrier." },
  out_for_delivery: { to: "delivered", label: "Mark delivered", lede: "Out for delivery today." },
};

export default function OrderNextStep(p: {
  journeyId: string;
  kind: Kind;
  status: string;
  hasDraft: boolean;
  paid: boolean;
  hasSpec: boolean;
  price: number | null;
  hasEmail: boolean;
  buildHref: string | null;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<Note>(null);
  const [notify, setNotify] = useState(true);
  const [carrier, setCarrier] = useState("");
  const [tracking, setTracking] = useState("");
  const [eta, setEta] = useState("");
  const [qNotes, setQNotes] = useState("");

  const post = async (url: string, body: Record<string, unknown>, tag: string, ok: (d: Record<string, unknown>) => string) => {
    setBusy(tag);
    setNote(null);
    try {
      const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) return setNote({ tone: "err", text: d.error || "Something went wrong." });
      setNote({ tone: "ok", text: ok(d) });
      router.refresh();
    } catch {
      setNote({ tone: "err", text: "Network problem — please try again." });
    } finally {
      setBusy(null);
    }
  };
  const journey = (action: string, extra: Record<string, unknown>, ok: (d: Record<string, unknown>) => string) => post("/api/admin/journey", { action, journeyId: p.journeyId, ...extra }, action, ok);
  const ship = (status: string, extra: Record<string, unknown> = {}) =>
    post("/api/admin/pipeline/move", { track: "shipping", id: p.journeyId, status, notify, ...extra }, `ship_${status}`, (d) => (d.emailed ? "Updated — client emailed." : d.emailError ? `Updated — email not sent (${d.emailError}).` : "Updated."));
  const EmailBox = ({ label }: { label: string }) => (
    <label className="bd-check"><input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} disabled={!p.hasEmail} /> {label}</label>
  );

  const s = p.status;
  let body: React.ReactNode = null;

  if (p.kind === "custom" && ["confirmed", "paid", "in_production"].includes(s)) {
    body = (
      <>
        <p className="bd-next-lede">Custom build — payment and production are run from the build request. It comes back here (and to the Shipping board) once it&apos;s marked made.</p>
        {p.buildHref ? <div className="bd-btns"><Link className="adm-btn" href={p.buildHref}>Open the build request →</Link></div> : null}
      </>
    );
  } else if (p.kind === "consultation" && !p.hasDraft && !p.paid) {
    body = p.hasSpec ? (
      <>
        <p className="bd-next-lede">Send the client their invoice. They get an email with a secure Shopify payment link{p.price ? ` for $${Number(p.price).toFixed(2)}` : ""}.</p>
        <div className="bd-btns">
          <button className="adm-btn" disabled={busy === "create_draft_order" || !p.price} onClick={() => window.confirm("Create the invoice and email it to the client?") && journey("create_draft_order", { price: p.price }, (d) => (d.emailed ? `Invoice emailed to ${d.emailTo}.` : `Invoice created but not emailed${d.emailTo ? "" : " (no email on file)"} — the link is in the Payment card.`))}>
            {busy === "create_draft_order" ? "Creating…" : "Create & email invoice"}
          </button>
        </div>
      </>
    ) : (
      <p className="bd-next-lede">Confirm the specification on the consultation first.</p>
    );
  } else if (p.hasDraft && !p.paid) {
    body = (
      <>
        <p className="bd-next-lede">Waiting for the client to pay. It moves on by itself when Shopify confirms payment — or check now.</p>
        <div className="bd-btns">
          <button className="adm-btn" disabled={busy === "check_payment"} onClick={() => journey("check_payment", {}, (d) => (d.paid ? `Paid${d.orderName ? ` — Shopify order ${d.orderName}` : ""}. Sent to the supplier.` : "Not paid yet."))}>
            {busy === "check_payment" ? "Checking…" : "Check payment with Shopify"}
          </button>
        </div>
      </>
    );
  } else if (s === "paid") {
    body = (
      <>
        <p className="bd-next-lede">Paid — thank you. Start production when the piece goes to be made.</p>
        <EmailBox label="Email the client that it's being made" />
        <div className="bd-btns"><button className="adm-btn" disabled={busy === "start_production"} onClick={() => journey("start_production", { notify }, (d) => (d.emailed ? "In production — client emailed." : "In production."))}>{busy === "start_production" ? "Saving…" : "Start production"}</button></div>
      </>
    );
  } else if (s === "in_production") {
    body = (
      <>
        <p className="bd-next-lede">Being made. When it&apos;s finished and checked against the specification (hairline, cap, colour, length, density, finishing), mark it made — it then goes to the Shipping board.</p>
        <EmailBox label="Email the client that it's finished" />
        <div className="bd-btns"><button className="adm-btn" disabled={busy === "mark_made"} onClick={() => window.confirm("Mark as made and checked? It moves to the Shipping board.") && journey("mark_made", { notify }, (d) => (d.emailed ? "Made — on the Shipping board. Client emailed." : "Made — on the Shipping board."))}>{busy === "mark_made" ? "Saving…" : "Mark as made → shipping"}</button></div>
      </>
    );
  } else if (s === "received" || s === "quality_check") {
    body = (
      <>
        <p className="bd-next-lede">Check the piece against the specification: hairline, cap, colour, length, density, finishing.</p>
        <label className="bs-field"><span>Notes (optional)</span><textarea rows={2} value={qNotes} onChange={(e) => setQNotes(e.target.value)} placeholder="e.g. Lace tinted, hairline plucked" /></label>
        <div className="bd-btns">
          <button className="adm-btn" disabled={busy === "quality_decision"} onClick={() => journey("quality_decision", { decision: "approved", notes: qNotes }, () => "Passed — it's on the Shipping board.")}>Passed quality check</button>
          <button className="adm-btn ghost" disabled={busy === "quality_decision"} onClick={() => journey("quality_decision", { decision: "rework_required", notes: qNotes }, () => "Marked for rework.")}>Needs rework</button>
        </div>
      </>
    );
  } else if (s === "approved" || s === "ready_for_dispatch") {
    body = (
      <>
        <p className="bd-next-lede">{s === "approved" ? (p.kind === "shop" ? "Paid — pack it from stock and ship." : "Made and checked — ready to pack and ship.") : "Packed and ready."} Add the parcel details to dispatch it — the client gets an email with a tracking link.</p>
        <div className="bd-compose">
          <div className="bd-compose-row">
            <label className="bs-field"><span>Carrier</span><input value={carrier} onChange={(e) => setCarrier(e.target.value)} placeholder="UPS, USPS, FedEx…" /></label>
            <label className="bs-field"><span>Tracking number</span><input value={tracking} onChange={(e) => setTracking(e.target.value)} /></label>
          </div>
          <label className="bs-field"><span>Estimated delivery (optional)</span><input type="date" value={eta} onChange={(e) => setEta(e.target.value)} /></label>
          <EmailBox label="Email the client with tracking" />
          <div className="bd-btns">
            <button className="adm-btn" disabled={busy === "ship_dispatched" || !carrier.trim() || !tracking.trim()} onClick={() => ship("dispatched", { carrier, tracking, eta: eta || undefined })}>{busy === "ship_dispatched" ? "Saving…" : "Dispatch"}</button>
            {s === "approved" ? <button className="adm-btn ghost" disabled={busy === "ship_ready_for_dispatch"} onClick={() => ship("ready_for_dispatch")}>Mark packed</button> : null}
          </div>
        </div>
      </>
    );
  } else if (SHIP_NEXT[s]) {
    const n = SHIP_NEXT[s];
    body = (
      <>
        <p className="bd-next-lede">{n.lede}</p>
        <EmailBox label="Email the client" />
        <div className="bd-btns">
          <button className="adm-btn" disabled={busy === `ship_${n.to}`} onClick={() => ship(n.to)}>{busy === `ship_${n.to}` ? "Saving…" : n.label}</button>
          {n.to !== "delivered" ? <button className="adm-btn ghost" disabled={busy === "ship_delivered"} onClick={() => window.confirm("Mark as delivered?") && ship("delivered")}>Mark delivered</button> : null}
        </div>
      </>
    );
  } else if (s === "delivered") {
    body = <p className="bd-next-lede">Delivered. The five-day aftercare check-in is scheduled automatically.</p>;
  } else {
    body = <p className="bd-next-lede">Nothing to do right now.</p>;
  }

  return (
    <div className="adm-card bd-next">
      <h2>Next step</h2>
      {note ? <p className={`bs-msg ${note.tone}`} role={note.tone === "err" ? "alert" : "status"}>{note.text}</p> : null}
      {body}
    </div>
  );
}
