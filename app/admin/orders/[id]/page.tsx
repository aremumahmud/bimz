import Link from "next/link";
import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { requestForJourney } from "@/lib/buildProduction";
import { shopifyAdminFetch } from "@/lib/shopify/adminClient";
import { trackingUrl, carrierTrackingUrl } from "@/lib/shipmentTracking";
import { siteUrl } from "@/lib/journey/notify";
import { stripTags } from "@/lib/text";
import OrderNextStep from "@/components/admin/OrderNextStep";
import { requireStaff } from "@/lib/requireStaff";

export const dynamic = "force-dynamic";

/* Staff: one order, start to finish — who it's for, what's being made, where
   it is (progress), the one next step, payment, shipping and the activity log.
   Three kinds: consultation orders (spec agreed at a consultation), custom
   builds (run from the build request) and shop orders (paid at checkout). */

const when = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleString("en-US", { timeZone: "America/Chicago", month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }) + " CT" : "—";
const day = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString("en-US", { timeZone: "America/Chicago", month: "short", day: "numeric", year: "numeric" }) : "—");
const money = (n: number | null | undefined) => (n == null ? "Price TBC" : `$${Number(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);

const SPEC_GROUPS = [
  { title: "Fit", fields: [["size", "Head size"], ["cap", "Cap"]] },
  { title: "Hair", fields: [["texture", "Texture"], ["colour", "Colour"], ["length", "Length"], ["density", "Density"]] },
  { title: "Build", fields: [["construction", "Construction"], ["special", "Special instructions"]] },
] as const;

const EVENT_LABEL: Record<string, string> = {
  "specification.confirmed": "Specification confirmed — order started",
  "invoice.created": "Invoice created",
  "order.created": "Payment received — sent to the supplier",
  "supplier.confirmed": "Supplier confirmed the order",
  "supplier.confirmation.missing": "Supplier confirmation overdue",
  "product.received": "Piece received from the supplier",
  "quality.approved": "Quality check passed",
  "quality.rejected": "Quality check — rework needed",
  "shipment.dispatched": "Dispatched",
  "shipment.delivered": "Delivered",
  "pipeline.moved": "Moved on a pipeline board",
  "payment.test": "Marked paid for testing (no real payment)",
  "production.started": "Production started",
  "production.made": "Made and checked — ready to pack",
};

type Step = { key: string; label: string };

export default async function OrderDetail({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff();
  const { id } = await params;
  const db = createAdminClient();
  const { data: j } = await db.from("order_journeys").select("*").eq("id", id).maybeSingle();
  if (!j) notFound();

  const [{ data: spec }, { data: quality }, { data: shipment }, { data: events }, { data: emails }, { data: booking }, { data: prof }] = await Promise.all([
    j.specification_id ? db.from("specifications").select("*").eq("id", j.specification_id).maybeSingle() : Promise.resolve({ data: null }),
    db.from("quality_checks").select("decision, notes, created_at").eq("order_journey_id", j.id).maybeSingle(),
    db.from("shipments").select("*").eq("order_journey_id", j.id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    db.from("events").select("type, payload, created_at").eq("order_journey_id", j.id).order("created_at", { ascending: false }).limit(40),
    db.from("email_log").select("subject, status, error, created_at, to_addr").eq("ref->>journeyId", j.id).order("created_at", { ascending: false }).limit(20),
    j.consultation_id ? db.from("bookings").select("id, slot_start, appointment_when, is_medical, details").eq("id", j.consultation_id).maybeSingle() : Promise.resolve({ data: null }),
    j.user_id ? db.from("profiles").select("full_name, email").eq("id", j.user_id).maybeSingle() : Promise.resolve({ data: null }),
  ]);

  const custom = j.price_source === "custom_quote";
  const kind: "consultation" | "custom" | "shop" = custom ? "custom" : j.specification_id || j.consultation_id ? "consultation" : "shop";
  const buildReq = custom ? await requestForJourney(db, j.id) : null;
  const bd = (booking?.details ?? {}) as { fullName?: string; email?: string; mobile?: string };
  const br = (buildReq?.data ?? {}) as { contact?: { name?: string; email?: string; phone?: string }; summary?: string; reference?: string; category?: string };
  const client = {
    name: stripTags(prof?.full_name || bd.fullName || br.contact?.name || "") || "Client",
    email: (prof?.email as string) || bd.email || br.contact?.email || null,
    phone: bd.mobile || br.contact?.phone || null,
  };
  const medical = Boolean(booking?.is_medical) || br.category === "medical";
  const status = String(j.fulfilment_status);

  // Live invoice state from Shopify (best-effort).
  let invoice: { url: string | null; name: string | null; paid: boolean; orderName: string | null } | null = null;
  if (j.shopify_draft_order_id) {
    const logged = (events ?? []).find((e) => e.type === "invoice.created")?.payload as { invoiceUrl?: string; draft?: string } | undefined;
    try {
      const r = await shopifyAdminFetch<{ draftOrder: { name: string; invoiceUrl: string | null; order: { name: string; displayFinancialStatus: string } | null } | null }>(
        `query($id: ID!) { draftOrder(id: $id) { name invoiceUrl order { name displayFinancialStatus } } }`,
        { id: `gid://shopify/DraftOrder/${j.shopify_draft_order_id}` },
      );
      const d = r.draftOrder;
      invoice = { url: d?.invoiceUrl ?? logged?.invoiceUrl ?? null, name: d?.name ?? logged?.draft ?? null, paid: Boolean(d?.order && /PAID|REFUNDED/.test(d.order.displayFinancialStatus)), orderName: d?.order?.name ?? null };
    } catch {
      invoice = { url: logged?.invoiceUrl ?? null, name: logged?.draft ?? null, paid: Boolean(j.shopify_order_id), orderName: j.shopify_order_name };
    }
  }
  const PAID_STATES = ["supplier_pending", "supplier_confirmed", "received", "quality_check", "paid", "in_production", "approved", "ready_for_dispatch", "dispatched", "in_transit", "out_for_delivery", "delivered"];
  const paid = Boolean(j.shopify_order_id) || Boolean(invoice?.paid) || PAID_STATES.includes(status);

  // Progress, per kind of order.
  const steps: Step[] =
    kind === "custom"
      ? [{ key: "invoice", label: "Invoice sent" }, { key: "paid", label: "Paid" }, { key: "production", label: "In production" }, { key: "made", label: "Made" }, { key: "dispatched", label: "Dispatched" }, { key: "delivered", label: "Delivered" }]
      : kind === "consultation"
        ? [{ key: "spec", label: "Spec agreed" }, { key: "invoice", label: "Invoice sent" }, { key: "paid", label: "Paid" }, { key: "production", label: "In production" }, { key: "made", label: "Made" }, { key: "dispatched", label: "Dispatched" }, { key: "delivered", label: "Delivered" }]
        : [{ key: "paid", label: "Paid" }, { key: "made", label: "Ready to pack" }, { key: "dispatched", label: "Dispatched" }, { key: "delivered", label: "Delivered" }];
  const at = (() => {
    const s = status;
    if (s === "delivered") return "delivered";
    if (["dispatched", "in_transit", "out_for_delivery"].includes(s)) return "dispatched";
    if (["approved", "ready_for_dispatch", "quality_check", "received"].includes(s)) return "made";
    if (["in_production", "supplier_pending", "supplier_confirmed"].includes(s)) return kind === "shop" ? "paid" : "production";
    if (s === "paid" || paid) return "paid";
    if (kind === "custom") return "invoice";
    if (j.shopify_draft_order_id) return "invoice";
    return kind === "consultation" ? "spec" : "paid";
  })();
  const atIdx = steps.findIndex((s) => s.key === at);
  const stepLabel = steps[atIdx]?.label ?? status;

  const track = shipment ? trackingUrl(siteUrl(), shipment.id) : null;
  const carrierLink = shipment ? carrierTrackingUrl(shipment.carrier, shipment.tracking_number) : null;
  const specRec = (spec ?? null) as Record<string, string | null> | null;

  const log = [
    ...(events ?? []).map((e) => ({ at: e.created_at as string, text: EVENT_LABEL[e.type as string] ?? (e.type as string).replace(/[._]/g, " "), detail: e.type === "invoice.created" ? `${money((e.payload as { price?: number }).price)}${(e.payload as { emailed?: boolean }).emailed ? ` · emailed to ${(e.payload as { emailTo?: string }).emailTo}` : " · not emailed"}` : null, client: false })),
    ...(emails ?? []).map((m) => ({ at: m.created_at as string, text: `Email: ${m.subject}`, detail: m.status === "sent" ? `Sent to ${m.to_addr}` : `Not sent — ${m.error}`, client: true })),
    { at: j.created_at as string, text: "Order created", detail: kind === "custom" ? "From a custom-build quote" : kind === "consultation" ? "From a consultation" : "From the shop", client: false },
  ].sort((a, b) => b.at.localeCompare(a.at));

  return (
    <div className="adm-page bd">
      <div className="adm-tabs"><Link href="/admin/orders">← Orders</Link> <Link href="/admin/shipping">Shipping board</Link></div>

      <header className="bd-head">
        <p className="bd-eyebrow">
          {j.shopify_order_name ? `Order ${j.shopify_order_name}` : invoice?.name ? `Invoice ${invoice.name}` : `Order ${j.id.slice(0, 8)}`} · {day(j.created_at)}
        </p>
        <h1>{client.name}</h1>
        <p className="bd-sum">{kind === "custom" ? br.summary || "Custom wig" : kind === "consultation" ? "Custom wig — agreed at consultation" : "Shop order"}</p>
        <div className="adm-ctags">
          <span className="adm-pill">{kind === "custom" ? "Custom build" : kind === "consultation" ? "Consultation order" : "Shop order"}</span>
          {medical ? <span className="adm-pill pill-medical">Medical</span> : null}
          <span className="adm-pill">{money(j.final_price)}</span>
          <span className={`adm-pill ${paid ? "pill-medical" : "prio-attention"}`}>{paid ? "Paid" : j.shopify_draft_order_id ? "Awaiting payment" : "Not invoiced"}</span>
        </div>
      </header>

      <ol className="bd-steps" aria-label={`Stage: ${stepLabel}`}>
        {steps.map((s, i) => (
          <li key={s.key} className={i < atIdx || (s.key === "delivered" && at === "delivered") ? "done" : i === atIdx ? "now" : undefined} aria-current={i === atIdx ? "step" : undefined}>
            <span aria-hidden="true">{i < atIdx || (s.key === "delivered" && at === "delivered") ? "✓" : i + 1}</span>{s.label}
          </li>
        ))}
      </ol>

      <div className="adm-clayout">
        <div className="adm-cmaincol">
          {/* The piece */}
          {kind === "custom" ? (
            <section className="adm-card bd-quote">
              <h2>The piece</h2>
              <p className="bd-next-lede">{br.summary || "Custom wig"}{br.reference ? ` · ${br.reference}` : ""}</p>
              {buildReq ? <div className="bs-actions"><Link className="adm-btn ghost" href={`/admin/builds/${buildReq.id}`}>Open the build request →</Link></div> : null}
            </section>
          ) : specRec ? (
            <section className="adm-card bd-quote">
              <header className="bs-head">
                <div><h2>Specification</h2><p>{specRec.status === "confirmed" ? `Confirmed${specRec.confirmed_at ? ` ${day(specRec.confirmed_at)}` : ""}` : "Draft"}</p></div>
                {booking ? <Link className="adm-btn ghost" href={`/admin/consultations/${booking.id}`}>Consultation →</Link> : null}
              </header>
              <div className="bs-groups">
                {SPEC_GROUPS.map((g) => {
                  const rows = g.fields.filter(([k]) => specRec[k]);
                  return (
                    <div key={g.title} className="bs-group od-spec">
                      <div className="od-spec-h">{g.title}</div>
                      {rows.length ? (
                        <dl className="ia-rows">{rows.map(([k, label]) => <div key={k}><dt>{label}</dt><dd>{specRec[k]}</dd></div>)}</dl>
                      ) : <p className="cp-none">Not specified</p>}
                    </div>
                  );
                })}
              </div>
            </section>
          ) : kind === "consultation" ? (
            <section className="adm-card"><h2>Specification</h2><p className="adm-empty">No specification linked. Confirm one from the consultation.</p></section>
          ) : null}

          {/* Payment */}
          <section className="adm-card bd-invoice">
            <h2>Payment</h2>
            <div className="bd-qgrid">
              <div className="bd-qprice"><span>Amount</span><b>{money(j.final_price)}</b></div>
              <div><span>Status</span><b>{paid ? "Paid" : j.shopify_draft_order_id ? "Invoice sent" : kind === "shop" ? "—" : "Not invoiced"}</b></div>
              <div><span>{j.shopify_order_name ? "Shopify order" : "Invoice"}</span><b>{j.shopify_order_name || invoice?.name || "—"}</b></div>
              <div><span>Pricing</span><b>{j.price_source === "consultant_adjusted" ? "Agreed at consultation" : j.price_source === "custom_quote" ? "Custom quote" : "Shop price"}</b></div>
            </div>
            {invoice?.url && !paid ? <p className="bd-link">Client&apos;s payment link: <code>{invoice.url}</code></p> : null}
          </section>

          {/* Shipping */}
          <section className="adm-card bd-invoice">
            <h2>Shipping</h2>
            {shipment ? (
              <>
                <div className="bd-qgrid">
                  <div><span>Carrier</span><b>{shipment.carrier || "—"}</b></div>
                  <div><span>Tracking</span><b className="adm-mono">{shipment.tracking_number || "—"}</b></div>
                  <div><span>Shipped</span><b>{day(shipment.shipping_date)}</b></div>
                  <div><span>{shipment.delivered_at ? "Delivered" : "Expected"}</span><b>{day(shipment.delivered_at || shipment.estimated_delivery)}</b></div>
                </div>
                <div className="bs-actions">
                  {track ? <a className="adm-btn ghost" href={track} target="_blank" rel="noreferrer">Client tracking page ↗</a> : null}
                  {carrierLink ? <a className="adm-btn ghost" href={carrierLink.url} target="_blank" rel="noreferrer">Track with {carrierLink.label} ↗</a> : null}
                </div>
              </>
            ) : (
              <p className="adm-empty">{["approved", "ready_for_dispatch"].includes(status) ? "Ready to ship — dispatch it from the Next step panel or the Shipping board." : kind === "shop" ? "Not shipped yet." : "Not shipped yet. It joins the Shipping board once it's made."}</p>
            )}
            {quality?.decision ? <p className="bd-shipline">Quality check: <b>{quality.decision === "approved" ? "Passed" : quality.decision.replace(/_/g, " ")}</b>{quality.notes ? ` — ${quality.notes}` : ""}</p> : null}
          </section>
        </div>

        <aside className="adm-cside">
          <OrderNextStep
            journeyId={j.id}
            kind={kind}
            status={status}
            hasDraft={Boolean(j.shopify_draft_order_id)}
            paid={paid}
            hasSpec={Boolean(spec)}
            price={j.final_price}
            hasEmail={Boolean(client.email)}
            buildHref={buildReq ? `/admin/builds/${buildReq.id}` : null}
          />

          <div className="adm-card">
            <h2>Client</h2>
            <dl className="adm-kv adm-kv-stack">
              <dt>Email</dt><dd>{client.email ? <a href={`mailto:${client.email}`}>{client.email}</a> : "—"}</dd>
              <dt>Phone</dt><dd>{client.phone || "—"}</dd>
              <dt>Account</dt><dd>{j.user_id ? "Signed-in client (sees it in My Bimz)" : "Guest — updates by email"}</dd>
              {booking ? (<><dt>Consultation</dt><dd><Link href={`/admin/consultations/${booking.id}`}>{booking.slot_start ? when(booking.slot_start) : booking.appointment_when || "View"} →</Link></dd></>) : null}
            </dl>
          </div>

          <div className="adm-card">
            <h2>Activity</h2>
            <ol className="bd-log">
              {log.map((h, i) => (
                <li key={i} className={h.client ? "client" : undefined}>
                  <b>{h.text}</b>
                  {h.detail ? <p>{h.detail}</p> : null}
                  <small>{when(h.at)}</small>
                </li>
              ))}
            </ol>
          </div>
        </aside>
      </div>
    </div>
  );
}
