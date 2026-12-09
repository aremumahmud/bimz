"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

/* Staff: the "next step" panel for a custom-build request — one clear action
   per stage — plus closing/reopening and notes. Talks to /api/admin/builds/action. */

type QuoteLite = { price: number; includes: string | null; leadTime: string | null; note: string | null; response: string | null; expired: boolean } | null;
type Note = { tone: "ok" | "err"; text: string; link?: string } | null;

export default function BuildActions(p: {
  id: string;
  status: string;
  hasEmail: boolean;
  medical: boolean;
  quote: QuoteLite;
  proposedName: string | null;
  nameStatus: string | null;
  approvedName: string | null;
  clientNote: string | null;
  invoiced: boolean;
  question: string | null;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<Note>(null);
  const [notify, setNotify] = useState(true);
  const [composing, setComposing] = useState(p.status === "reviewing" && !p.quote);
  const [q, setQ] = useState({
    price: p.quote ? String(p.quote.price) : "",
    leadTime: p.quote?.leadTime ?? "",
    includes: p.quote?.includes ?? "",
    note: p.quote?.note ?? "",
    validDays: "14",
    nameStatus: p.nameStatus && p.nameStatus !== "pending_approval" ? p.nameStatus : "approved",
    approvedName: p.approvedName ?? "",
  });
  const [closing, setClosing] = useState(false);
  const [closeMsg, setCloseMsg] = useState("");
  const [accepting, setAccepting] = useState(false);
  const [acceptMsg, setAcceptMsg] = useState("");
  const [clientNote, setClientNote] = useState(p.clientNote ?? "");
  const [internal, setInternal] = useState("");
  const [reply, setReply] = useState("");

  const act = async (action: string, extra: Record<string, unknown> = {}, ok?: (d: Record<string, unknown>) => string) => {
    setBusy(action);
    setNote(null);
    try {
      const res = await fetch("/api/admin/builds/action", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: p.id, action, ...extra }) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNote({ tone: "err", text: d.error || "Something went wrong." });
        return false;
      }
      setNote({ tone: "ok", text: ok ? ok(d) : "Saved.", link: typeof d.link === "string" && !d.emailed ? d.link : undefined });
      router.refresh();
      return true;
    } catch {
      setNote({ tone: "err", text: "Network problem — please try again." });
      return false;
    } finally {
      setBusy(null);
    }
  };

  const emailedText = (d: Record<string, unknown>, yes: string, no: string) => (d.emailed ? yes : no);
  const set = (k: keyof typeof q) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setQ((s) => ({ ...s, [k]: e.target.value }));
  const revising = Boolean(p.quote);
  const open = !["accepted", "invoiced", "declined"].includes(p.status);

  const sendQuote = async () => {
    if (!(Number(q.price) > 0)) return setNote({ tone: "err", text: "Enter a price above $0." });
    if (p.proposedName && q.nameStatus === "changed" && !q.approvedName.trim()) return setNote({ tone: "err", text: "Enter the name you'd suggest." });
    if (!window.confirm(`${revising ? "Send a revised quote" : "Send this quote"} for $${Number(q.price).toFixed(2)}? The client gets an email with a private link to accept or decline.${revising ? " Their old link will stop working." : ""}`)) return;
    const ok = await act("send_quote", { ...q, nameStatus: p.proposedName ? q.nameStatus : undefined }, (d) =>
      emailedText(d, "Quote emailed. You'll be notified when the client answers.", "Quote saved, but the email couldn't be sent — copy the private link below to the client:"),
    );
    if (ok) setComposing(false);
  };

  return (
    <>
      <div className="adm-card bd-next">
        <h2>Next step</h2>
        {note ? (
          <p className={`bs-msg ${note.tone}`} role={note.tone === "err" ? "alert" : "status"}>
            {note.text}
            {note.link ? <code>{note.link}</code> : null}
          </p>
        ) : null}

        {/* A client question comes first */}
        {p.question ? (
          <div className="bd-ask">
            <span>The client asked</span>
            <blockquote>“{p.question}”</blockquote>
            <label className="bs-field"><span>Your reply (emailed to them{p.status === "quote_sent" ? ", with their quote link" : ""})</span>
              <textarea rows={4} value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Write your answer…" />
            </label>
            <div className="bd-btns">
              <button className="adm-btn" disabled={busy === "reply" || !reply.trim() || !p.hasEmail} onClick={async () => (await act("reply", { message: reply }, () => "Reply emailed to the client.")) && setReply("")}>
                {busy === "reply" ? "Sending…" : "Send reply"}
              </button>
            </div>
            <p className="bd-hint">Need to change the price or terms? Use “Revise the quote” below instead.</p>
          </div>
        ) : null}

        {/* Received → review */}
        {p.status === "new" && !composing ? (
          <>
            <p className="bd-next-lede">Have a look at the design, then start the review — or go straight to the quote.</p>
            <label className="bd-check"><input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} disabled={!p.hasEmail} /> Email the client that it&apos;s in review</label>
            <div className="bd-btns">
              <button className="adm-btn" disabled={busy === "start_review"} onClick={() => act("start_review", { notify }, (d) => emailedText(d, "Moved to review — client emailed.", "Moved to review."))}>
                {busy === "start_review" ? "Saving…" : "Start review"}
              </button>
              <button className="adm-btn ghost" onClick={() => setComposing(true)}>Write the quote</button>
            </div>
          </>
        ) : null}

        {/* Quote sent and waiting */}
        {p.status === "quote_sent" && p.quote && !composing ? (
          <>
            <p className="bd-next-lede">
              {p.quote.expired ? "The quote has expired without an answer. Send a fresh one, or close the request." : "Waiting for the client to accept or decline. You'll get an email as soon as they answer."}
            </p>
            <div className="bd-btns">
              <button className="adm-btn ghost" onClick={() => setComposing(true)}>{p.quote.expired ? "Send a fresh quote" : "Revise the quote"}</button>
              <button className="adm-btn ghost" onClick={() => setAccepting((v) => !v)}>Client accepted by phone or email</button>
            </div>
            {accepting ? (
              <div className="bd-sub">
                <label className="bs-field"><span>How did they accept? (for the log)</span><input value={acceptMsg} onChange={(e) => setAcceptMsg(e.target.value)} placeholder="e.g. Accepted on a call, Dec 9" /></label>
                <label className="bd-check"><input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} disabled={!p.hasEmail} /> Email them a thank-you</label>
                <button className="adm-btn" disabled={busy === "mark_accepted"} onClick={() => act("mark_accepted", { notify, message: acceptMsg }, () => "Marked as accepted. Next: create the invoice.")}>
                  {busy === "mark_accepted" ? "Saving…" : "Mark as accepted"}
                </button>
              </div>
            ) : null}
          </>
        ) : null}

        {/* Quote composer */}
        {composing && open ? (
          <div className="bd-compose">
            <p className="bd-next-lede">{revising ? "Send an updated quote. It replaces the earlier one." : "Write the quote. The client gets an email with a private link to accept, decline or ask a question."}</p>
            <div className="bd-compose-row">
              <label className="bs-field"><span>Price</span><span className="bs-price"><i aria-hidden="true">$</i><input type="number" inputMode="decimal" min="1" step="0.01" value={q.price} onChange={set("price")} placeholder="0.00" /></span></label>
              <label className="bs-field"><span>Valid for</span>
                <select value={q.validDays} onChange={set("validDays")} className="bd-select">
                  <option value="7">7 days</option><option value="14">14 days</option><option value="30">30 days</option>
                </select>
              </label>
            </div>
            <label className="bs-field"><span>Ready in</span><input value={q.leadTime} onChange={set("leadTime")} placeholder="e.g. 3–4 weeks after payment" maxLength={80} /></label>
            <label className="bs-field"><span>What&apos;s included</span><textarea rows={3} value={q.includes} onChange={set("includes")} placeholder={"e.g. Hand-made cap fitted to your measurements\nFirst styling and a fitting\nFree fit adjustments"} /></label>
            <label className="bs-field"><span>Note to the client (optional)</span><textarea rows={2} value={q.note} onChange={set("note")} placeholder="A personal line from Bimpe" /></label>
            {p.proposedName ? (
              <>
                <label className="bs-field"><span>Their wig name “{p.proposedName}”</span>
                  <select value={q.nameStatus} onChange={set("nameStatus")} className="bd-select">
                    <option value="approved">Approve this name</option>
                    <option value="changed">Suggest a different name</option>
                    <option value="pending_approval">Decide later</option>
                  </select>
                </label>
                {q.nameStatus === "changed" ? <label className="bs-field"><span>Suggested name</span><input value={q.approvedName} onChange={set("approvedName")} maxLength={60} placeholder="e.g. Sunday Glow" /></label> : null}
              </>
            ) : null}
            {!p.hasEmail ? <p className="bs-msg err">There&apos;s no email on this request, so a quote can&apos;t be sent.</p> : null}
            <div className="bd-btns">
              <button className="adm-btn" disabled={busy === "send_quote" || !p.hasEmail} onClick={sendQuote}>{busy === "send_quote" ? "Sending…" : revising ? "Send revised quote" : "Send quote"}</button>
              {p.status !== "reviewing" || p.quote ? <button className="adm-btn ghost" onClick={() => setComposing(false)}>Cancel</button> : null}
            </div>
          </div>
        ) : null}

        {p.status === "reviewing" && !composing ? (
          <>
            <p className="bd-next-lede">When you&apos;re ready, write the quote.</p>
            <div className="bd-btns"><button className="adm-btn" onClick={() => setComposing(true)}>Write the quote</button></div>
          </>
        ) : null}

        {/* Accepted → invoice */}
        {p.status === "accepted" ? (
          <>
            <p className="bd-next-lede">The client accepted. Create the Shopify invoice — they&apos;ll get an email with a secure payment link, and the order appears in Orders.</p>
            {p.medical ? <p className="bd-hint">Medical piece: their intake and consents must be complete first.</p> : null}
            <div className="bd-btns">
              <button
                className="adm-btn"
                disabled={busy === "create_invoice" || p.invoiced}
                onClick={() => window.confirm(`Create the invoice for $${p.quote?.price.toFixed(2)} and email it to the client?`) && act("create_invoice", {}, (d) => emailedText(d, "Invoice created and emailed to the client.", "Invoice created — the email couldn't be sent, so share the invoice link from the Invoice card."))}
              >
                {busy === "create_invoice" ? "Creating…" : "Create & email invoice"}
              </button>
            </div>
          </>
        ) : null}

        {/* Invoiced → paid */}
        {p.status === "invoiced" ? (
          <>
            <p className="bd-next-lede">Waiting for the client to pay. This moves to Paid on its own once Shopify confirms payment — or check now.</p>
            <div className="bd-btns">
              <button className="adm-btn" disabled={busy === "check_payment"} onClick={() => act("check_payment", {}, (d) => (d.paid ? `Paid${d.orderName ? ` — Shopify order ${d.orderName}` : ""}. Client emailed.` : "Not paid yet."))}>
                {busy === "check_payment" ? "Checking…" : "Check payment with Shopify"}
              </button>
              <button className="adm-btn ghost" onClick={() => setAccepting((v) => !v)}>Paid another way</button>
            </div>
            {accepting ? (
              <div className="bd-sub">
                <label className="bd-check"><input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} disabled={!p.hasEmail} /> Email the client a payment receipt</label>
                <button className="adm-btn" disabled={busy === "mark_paid"} onClick={() => window.confirm("Mark this piece as paid? Only do this if you've received the payment.") && act("mark_paid", { notify }, (d) => emailedText(d, "Marked as paid — client emailed.", "Marked as paid."))}>
                  {busy === "mark_paid" ? "Saving…" : "Mark as paid"}
                </button>
              </div>
            ) : null}
          </>
        ) : null}

        {/* Paid → in production */}
        {p.status === "paid" ? (
          <>
            <p className="bd-next-lede">Paid. Start production when the piece goes to be made.</p>
            <label className="bd-check"><input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} disabled={!p.hasEmail} /> Email the client that it&apos;s being made</label>
            <div className="bd-btns">
              <button className="adm-btn" disabled={busy === "start_production"} onClick={() => act("start_production", { notify }, (d) => emailedText(d, "In production — client emailed.", "In production."))}>
                {busy === "start_production" ? "Saving…" : "Start production"}
              </button>
            </div>
          </>
        ) : null}

        {/* In production → made (hands over to shipping) */}
        {p.status === "in_production" ? (
          <>
            <p className="bd-next-lede">Being made. When it&apos;s finished and checked, mark it made — it then appears on the Shipping board.</p>
            <label className="bd-check"><input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} disabled={!p.hasEmail} /> Email the client that it&apos;s finished</label>
            <div className="bd-btns">
              <button className="adm-btn" disabled={busy === "mark_made"} onClick={() => window.confirm("Mark this piece as made and passed its final check? It moves to the Shipping board.") && act("mark_made", { notify }, (d) => emailedText(d, "Made — it's on the Shipping board. Client emailed.", "Made — it's on the Shipping board."))}>
                {busy === "mark_made" ? "Saving…" : "Mark as made → shipping"}
              </button>
            </div>
          </>
        ) : null}

        {p.status === "produced" ? (
          <>
            <p className="bd-next-lede">Made and handed to shipping. Dispatch and tracking continue on the Shipping board.</p>
            <div className="bd-btns"><a className="adm-btn ghost" href="/admin/shipping">Open the Shipping board →</a></div>
          </>
        ) : null}

        {p.status === "declined" ? (
          <>
            <p className="bd-next-lede">This request is closed.</p>
            <div className="bd-btns"><button className="adm-btn ghost" disabled={busy === "reopen"} onClick={() => act("reopen", {}, () => "Reopened — it's back in review.")}>Reopen</button></div>
          </>
        ) : null}

        {/* Close */}
        {!["invoiced", "paid", "in_production", "produced", "declined"].includes(p.status) ? (
          <div className="bd-close">
            {!closing ? (
              <button className="bd-textbtn" onClick={() => setClosing(true)}>Close this request…</button>
            ) : (
              <div className="bd-sub">
                <label className="bs-field"><span>Message to the client (optional)</span><textarea rows={2} value={closeMsg} onChange={(e) => setCloseMsg(e.target.value)} placeholder="e.g. We can't source this colour right now…" /></label>
                <label className="bd-check"><input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} disabled={!p.hasEmail} /> Email the client</label>
                <div className="bd-btns">
                  <button className="adm-btn danger" disabled={busy === "close"} onClick={async () => (await act("close", { notify, message: closeMsg }, (d) => emailedText(d, "Closed — client emailed.", "Closed."))) && setClosing(false)}>
                    {busy === "close" ? "Closing…" : "Close request"}
                  </button>
                  <button className="adm-btn ghost" onClick={() => setClosing(false)}>Cancel</button>
                </div>
              </div>
            )}
          </div>
        ) : null}
      </div>

      <div className="adm-card bd-notes">
        <h2>Notes</h2>
        <label className="bs-field">
          <span>Shown to the client in My Bimz</span>
          <textarea rows={2} maxLength={500} value={clientNote} onChange={(e) => setClientNote(e.target.value)} placeholder="e.g. Bimpe is sourcing your colour — quote by Friday." />
        </label>
        <div className="bd-btns">
          <button className="adm-btn ghost" disabled={busy === "client_note" || clientNote === (p.clientNote ?? "")} onClick={() => act("client_note", { message: clientNote }, () => "My Bimz note saved.")}>Save note</button>
        </div>
        <label className="bs-field">
          <span>Team note (staff only, goes in the activity log)</span>
          <textarea rows={2} maxLength={1000} value={internal} onChange={(e) => setInternal(e.target.value)} placeholder="e.g. Called her — prefers a lighter density." />
        </label>
        <div className="bd-btns">
          <button className="adm-btn ghost" disabled={busy === "internal_note" || !internal.trim()} onClick={async () => (await act("internal_note", { message: internal }, () => "Added to the activity log.")) && setInternal("")}>Add to log</button>
        </div>
      </div>
    </>
  );
}
