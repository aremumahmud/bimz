import Link from "next/link";
import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { signUploadPath } from "@/lib/supabase/storage";
import { REQUEST_STAGES, stageInfo, nameLine } from "@/lib/buildRequestStatus";
import { isExpired, money, questionsOf, quoteUrl, type HistoryItem, type Invoice, type Quote } from "@/lib/buildQuote";
import { siteUrl } from "@/lib/journey/notify";
import { stripTags } from "@/lib/text";
import BuildActions from "@/components/admin/BuildActions";
import { previewKey, sanitizeSelections } from "@/lib/wigBuilder";
import { lookupPreview } from "@/lib/wigPreviews";
import { requireStaff } from "@/lib/requireStaff";

export const dynamic = "force-dynamic";

/* Staff: one custom-build request, start to finish. Left: the design and
   the quote. Right: the next step (one clear action), client details and
   the activity log. */

const when = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleString("en-US", { timeZone: "America/Chicago", month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }) + " CT" : "—";
const day = (iso: string) => new Date(iso).toLocaleDateString("en-US", { timeZone: "America/Chicago", month: "short", day: "numeric", year: "numeric" });

export default async function BuildRequestPage({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff();
  const { id } = await params;
  const db = createAdminClient();
  const { data: row } = await db.from("form_submissions").select("id, type, created_at, client_name, client_user_id, data").eq("id", id).maybeSingle();
  if (!row || row.type !== "builder_request") notFound();

  const d = (row.data ?? {}) as Record<string, unknown>;
  const status = (d.status as string) || "new";
  const st = stageInfo(status);
  const contact = (d.contact ?? {}) as { name?: string; email?: string; phone?: string | null; contactPref?: string };
  const name = stripTags(contact.name || row.client_name) || "Client";
  const design = Array.isArray(d.design) ? (d.design as { label: string; value: string; chosen?: boolean }[]) : [];
  const quote = (d.quote as Quote | undefined) ?? null;
  const pastQuotes = ((d.quotes as Quote[]) ?? []).slice().reverse();
  const invoice = (d.invoice as Invoice | undefined) ?? null;
  const history = ((d.history as HistoryItem[]) ?? []).slice().reverse();
  const questions = questionsOf(d.history as HistoryItem[]);
  const waiting = questions.filter((x) => !x.answered);
  const photo = typeof d.inspirationPhotoPath === "string" ? await signUploadPath(d.inspirationPhotoPath, 60 * 60).catch(() => null) : null;
  // Older requests may not have stored the preview: work it out from their choices.
  const fallback = !d.previewId && d.selections ? previewKey(sanitizeSelections(d.selections)) : null;
  const found = fallback ? lookupPreview(fallback) : null;
  const preview = typeof d.previewId === "string" ? `/builder-previews/${d.previewId}.webp` : found?.status === "match" ? found.src : null;
  const wig = nameLine(d.proposedName as string | null, d.proposedNameStatus as string | null, d.approvedName as string | null);
  const closed = status === "declined";
  const at = REQUEST_STAGES.findIndex((s) => s.key === status);
  const link = quote ? quoteUrl(siteUrl(), row.id, quote.version) : null;

  // After it's made, show where the parcel is.
  const SHIP_LABEL: Record<string, string> = { approved: "Waiting to be packed", ready_for_dispatch: "Packed & ready", dispatched: "Dispatched", in_transit: "In transit", out_for_delivery: "Out for delivery", delivered: "Delivered" };
  const [{ data: journey }, { data: ship }] = invoice?.journeyId
    ? await Promise.all([
        db.from("order_journeys").select("fulfilment_status, shopify_order_name").eq("id", invoice.journeyId).maybeSingle(),
        db.from("shipments").select("carrier, tracking_number").eq("order_journey_id", invoice.journeyId).order("created_at", { ascending: false }).limit(1).maybeSingle(),
      ])
    : [{ data: null }, { data: null }];
  const shipping = status === "produced" && journey ? SHIP_LABEL[String(journey.fulfilment_status)] ?? null : null;

  // Received is always the first entry, even for requests from before the log existed.
  const timeline: HistoryItem[] = [...history, { at: (d.submittedAt as string) ?? row.created_at, by: "Client", event: "Request received", detail: (d.summary as string) ?? null }];

  return (
    <div className="adm-page bd">
      <div className="adm-tabs"><Link href="/admin/consultations?view=builds">← Custom builds</Link> <Link href="/admin/pipeline?track=build">Pipeline</Link></div>

      <header className="bd-head">
        <div>
          <p className="bd-eyebrow">Custom build · <span className="adm-mono">{String(d.reference ?? "")}</span> · {day(row.created_at)}</p>
          <h1>{name}</h1>
          <p className="bd-sum">{String(d.summary ?? "Custom wig")}</p>
          <div className="adm-ctags">
            {d.category === "medical" ? <span className="adm-pill pill-medical">Medical</span> : <span className="adm-pill pill-fashion">Fashion</span>}
            <span className={`adm-pill adm-cstatus bst-${status}`}>{st.label}</span>
            {quote ? <span className="adm-pill">{money(quote.price)}</span> : null}
            {shipping ? <span className="adm-pill pill-medical">Shipping · {shipping}</span> : null}
            {waiting.length ? <span className="adm-pill prio-attention">{waiting.length === 1 ? "Question waiting" : `${waiting.length} questions waiting`}</span> : null}
          </div>
        </div>
      </header>

      {closed ? (
        <p className="bd-closed">This request is closed{d.closedReason ? ` — “${String(d.closedReason)}”` : quote?.response === "declined" && quote.responseMessage ? ` — the client said: “${quote.responseMessage}”` : ""}.</p>
      ) : (
        <ol className="bd-steps" aria-label={`Stage: ${st.label}`}>
          {REQUEST_STAGES.map((s, i) => (
            <li key={s.key} className={i < at ? "done" : i === at ? "now" : undefined} aria-current={i === at ? "step" : undefined}>
              <span aria-hidden="true">{i < at ? "✓" : i + 1}</span>{s.label}
            </li>
          ))}
        </ol>
      )}

      <div className="adm-clayout">
        <div className="adm-cmaincol">
          {questions.length ? (
            <section className={`adm-card bd-qs${waiting.length ? " waiting" : ""}`}>
              <header className="bs-head">
                <div><h2>Client questions</h2><p>{waiting.length ? "Reply from the panel on the right — it's emailed to the client." : "All answered."}</p></div>
                <span className={`bs-status ${waiting.length ? "draft" : "ok"}`}>{waiting.length ? `${waiting.length} waiting` : "Answered"}</span>
              </header>
              <ol className="bd-qlist">
                {questions.slice().reverse().map((x, i) => (
                  <li key={i} className={x.answered ? "done" : "open"}>
                    <blockquote>“{x.text}”</blockquote>
                    <small>Asked {when(x.at)}</small>
                    {x.reply ? <p className="bd-qreply"><span>Your reply</span>{x.reply}</p> : <p className="bd-qreply none">Not answered yet</p>}
                  </li>
                ))}
              </ol>
            </section>
          ) : null}

          {/* The design */}
          <section className="adm-card bd-design">
            <h2>Their design</h2>
            <div className="bd-design-grid">
              <div className="bd-media">
                {preview ? (
                  <figure><img src={preview} alt="Style reference the client saw" /><figcaption>Style reference shown to the client</figcaption></figure>
                ) : <div className="bd-nomedia">No style preview saved — this request was sent before the builder was limited to previewed styles</div>}
                {photo ? (
                  <figure><a href={photo} target="_blank" rel="noreferrer"><img src={photo} alt="Client's inspiration photo" /></a><figcaption>Their inspiration photo (private link, 1 hour)</figcaption></figure>
                ) : null}
              </div>
              <dl className="ia-rows bd-rows">
                {design.map((r) => (
                  <div key={r.label}><dt>{r.label}</dt><dd className={r.chosen === false ? "bd-unset" : undefined}>{r.value}</dd></div>
                ))}
                {wig ? <div><dt>Wig name</dt><dd>{wig}</dd></div> : null}
              </dl>
            </div>
          </section>

          {/* The quote */}
          {quote ? (
            <section className="adm-card bd-quote">
              <header className="bs-head">
                <div>
                  <h2>Quote{quote.version > 1 ? ` · version ${quote.version}` : ""}</h2>
                  <p>Sent {when(quote.sentAt)}{quote.sentBy ? ` by ${quote.sentBy}` : ""}</p>
                </div>
                <span className={`bs-status ${quote.response === "accepted" ? "ok" : quote.response === "declined" ? "" : isExpired(quote) ? "" : "draft"}`}>
                  {quote.response === "accepted" ? "Accepted" : quote.response === "declined" ? "Declined" : isExpired(quote) ? "Expired" : quote.viewedAt ? "Opened by the client" : "Not opened yet"}
                </span>
              </header>
              <div className="bd-qgrid">
                <div className="bd-qprice"><span>Price</span><b>{money(quote.price)}</b></div>
                <div><span>Ready in</span><b>{quote.leadTime || "—"}</b></div>
                <div><span>Valid until</span><b>{day(quote.validUntil)}</b></div>
                <div><span>{quote.respondedAt ? "Answered" : "Opened"}</span><b>{quote.respondedAt ? day(quote.respondedAt) : quote.viewedAt ? day(quote.viewedAt) : "Not yet"}</b></div>
              </div>
              {quote.includes ? <div className="ia-long"><span>What&apos;s included</span><p>{quote.includes}</p></div> : null}
              {quote.note ? <div className="ia-long"><span>Note to the client</span><p>{quote.note}</p></div> : null}
              {quote.responseMessage ? <blockquote className="bd-said"><span>The client said</span>“{quote.responseMessage}”</blockquote> : null}
              {link && !quote.response ? <p className="bd-link">Client&apos;s private link: <code>{link}</code></p> : null}
              {pastQuotes.length ? (
                <details className="bd-past">
                  <summary>Earlier quotes ({pastQuotes.length})</summary>
                  <ul>{pastQuotes.map((p) => <li key={p.version}>v{p.version} · {money(p.price)} · sent {day(p.sentAt)}</li>)}</ul>
                </details>
              ) : null}
            </section>
          ) : null}

          {invoice ? (
            <section className="adm-card bd-invoice">
              <h2>Invoice</h2>
              <div className="bd-qgrid">
                <div className="bd-qprice"><span>Amount</span><b>{money(invoice.price)}</b></div>
                <div><span>Shopify draft</span><b>{invoice.name}</b></div>
                <div><span>Created</span><b>{day(invoice.sentAt)}</b></div>
                <div><span>Paid</span><b>{d.paidAt ? day(String(d.paidAt)) : "Not yet"}</b></div>
              </div>
              {shipping ? (
                <p className="bd-shipline">Shipping: <b>{shipping}</b>{ship?.tracking_number ? ` · ${ship.carrier || "Carrier"} ${ship.tracking_number}` : ""}{journey?.shopify_order_name ? ` · Order ${journey.shopify_order_name}` : ""}</p>
              ) : null}
              <div className="bs-actions">
                {invoice.invoiceUrl ? <a className="adm-btn ghost" href={invoice.invoiceUrl} target="_blank" rel="noreferrer">Open invoice ↗</a> : null}
                {invoice.journeyId ? <Link className="adm-btn" href={`/admin/orders/${invoice.journeyId}`}>Follow the order →</Link> : null}
              </div>
            </section>
          ) : null}
        </div>

        <aside className="adm-cside">
          <BuildActions
            id={row.id}
            status={status}
            hasEmail={Boolean(contact.email)}
            medical={d.category === "medical"}
            quote={quote ? { price: quote.price, includes: quote.includes, leadTime: quote.leadTime, note: quote.note, response: quote.response ?? null, expired: isExpired(quote) } : null}
            proposedName={(d.proposedName as string) ?? null}
            nameStatus={(d.proposedNameStatus as string) ?? null}
            approvedName={(d.approvedName as string) ?? null}
            clientNote={(d.clientNote as string) ?? null}
            invoiced={Boolean(invoice)}
            question={waiting.length ? waiting[waiting.length - 1].text : null}
          />

          <div className="adm-card">
            <h2>Client</h2>
            <dl className="adm-kv adm-kv-stack">
              <dt>Email</dt><dd>{contact.email ? <a href={`mailto:${contact.email}?subject=${encodeURIComponent(`Your custom wig ${String(d.reference ?? "")}`)}`}>{contact.email}</a> : "—"}</dd>
              <dt>Phone</dt><dd>{contact.phone || "—"}</dd>
              <dt>Prefers</dt><dd>{contact.contactPref || "Email"}</dd>
              <dt>Account</dt><dd>{row.client_user_id ? "Signed-in client (sees updates in My Bimz)" : "Guest — updates by email only"}</dd>
            </dl>
          </div>

          <div className="adm-card">
            <h2>Activity</h2>
            <ol className="bd-log">
              {timeline.map((h, i) => (
                <li key={i} className={h.by === "Client" ? "client" : undefined}>
                  <b>{h.event}</b>
                  {h.detail ? <p>{h.detail.replace(/^v\d+: /, "")}</p> : null}
                  <small>{when(h.at)} · {h.by}</small>
                </li>
              ))}
            </ol>
          </div>
        </aside>
      </div>
    </div>
  );
}
