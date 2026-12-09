import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { sendEmail } from "@/lib/email/resend";
import { emailShell } from "@/lib/email/template";
import { siteUrl } from "@/lib/journey/notify";
import { shopifyAdminFetch } from "@/lib/shopify/adminClient";
import { stripTags } from "@/lib/text";
import { money, withHistory, type Invoice } from "@/lib/buildQuote";

/* Custom builds after the invoice: Paid → In production → Made. Only when a
   piece is marked Made does its order move to the Shipping board ("Quality
   approved"); ready-made orders keep their own supplier/quality route.
   Shared by the request page, the pipeline board and the Shopify webhook. */

export const PRODUCTION_FLOW = ["invoiced", "paid", "in_production", "produced"] as const;
type Row = { id: string; client_name: string | null; data: Record<string, unknown> };
export type StepResult = { ok: true; emailed: boolean } | { ok: false; error: string; code: number };

const esc = (v: unknown) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const button = (href: string, label: string) =>
  `<p style="margin:20px 0 6px"><a href="${esc(href)}" style="display:inline-block;background:#1B0E17;color:#fff;text-decoration:none;padding:12px 22px;border-radius:999px;font-family:Arial,sans-serif;font-size:14px;font-weight:bold">${esc(label)}</a></p>`;
const foot = `<p style="font-size:13px;color:#9a93a3;margin-top:18px">Questions? Reply to this email or call +1 (832) 359-9658.</p>`;

function stepEmail(step: "paid" | "in_production" | "produced", c: { name: string; reference: string | null; price?: number; signedIn: boolean }) {
  const first = esc((c.name || "").trim().split(" ")[0] || "there");
  const ref = c.reference ? ` (${esc(c.reference)})` : "";
  const follow = c.signedIn ? button(`${siteUrl()}/profile?tab=builds`, "Follow it in My Bimz") : "";
  if (step === "paid")
    return {
      subject: `Payment received — thank you${ref}`,
      html: emailShell(`Thank you, ${first}.`, `<p>We've received your payment${c.price ? ` of <b>${esc(money(c.price))}</b>` : ""}. Your custom piece is now in the queue — we'll let you know the moment it goes into production.</p>${follow}${foot}`),
    };
  if (step === "in_production")
    return {
      subject: `Your custom wig is being made${ref}`,
      html: emailShell(`It's being made, ${first}.`, `<p>Your custom piece is now in production. Each one is made by hand to your design, so it takes a little time — we'll be in touch as soon as it's finished.</p>${follow}${foot}`),
    };
  return {
    subject: `Your custom wig is finished${ref}`,
    html: emailShell(`It's ready, ${first}!`, `<p>Your custom piece is finished and has passed our final check. We're preparing it to ship now — you'll get tracking details as soon as it's on its way.</p>${follow}${foot}`),
  };
}

/** "Being made" / "finished" emails for consultation orders (same wording as custom builds). */
export function productionEmail(step: "in_production" | "produced", name: string) {
  return stepEmail(step, { name, reference: null, signedIn: false });
}

/** Find the custom-build request behind an order journey. */
export async function requestForJourney(db: SupabaseClient, journeyId: string): Promise<Row | null> {
  const { data } = await db.from("form_submissions").select("id, client_name, data").eq("type", "builder_request").eq("data->invoice->>journeyId", journeyId).limit(1);
  return (data?.[0] as Row) ?? null;
}

/** Move a custom build to paid / in production / made, with its side effects. */
export async function setBuildStep(
  db: SupabaseClient,
  row: Row,
  step: "paid" | "in_production" | "produced",
  o: { by: string; notify: boolean; orderId?: string | null; orderName?: string | null; userId?: string | null },
): Promise<StepResult> {
  const d = row.data;
  const status = (d.status as string) || "new";
  const invoice = (d.invoice as Invoice | undefined) ?? null;
  const from = PRODUCTION_FLOW.indexOf(status as (typeof PRODUCTION_FLOW)[number]);
  const to = PRODUCTION_FLOW.indexOf(step);
  if (!invoice) return { ok: false, code: 409, error: "Create the invoice first." };
  if (from < 0) return { ok: false, code: 409, error: "This request isn't at the production stage." };
  if (from === to) return { ok: true, emailed: false };
  if (to > from + 1) return { ok: false, code: 409, error: step === "produced" ? "Start production first." : "Mark it paid first." };
  if (to < from) return { ok: false, code: 409, error: "Use the request page to step back." };

  const now = new Date().toISOString();
  const label = step === "paid" ? "Payment received" : step === "in_production" ? "Production started" : "Marked as made — handed to shipping";
  const next: Record<string, unknown> = {
    ...d,
    status: step,
    statusUpdatedAt: now,
    statusUpdatedBy: o.by,
    ...(step === "paid" ? { paidAt: now, ...(o.orderName ? { shopifyOrderName: o.orderName } : {}) } : {}),
    ...(step === "in_production" ? { productionStartedAt: now } : {}),
    ...(step === "produced" ? { producedAt: now } : {}),
    history: withHistory(d, { by: o.by, event: label, detail: step === "paid" && o.orderName ? `Shopify order ${o.orderName}` : null }),
  };
  // Only move from the status we read, so a webhook and a click can't both apply it.
  const { data: done, error } = await db.from("form_submissions").update({ data: next }).eq("id", row.id).eq("data->>status", status).select("id");
  if (error) return { ok: false, code: 500, error: "Couldn't save." };
  if (!done?.length) return { ok: true, emailed: false };

  if (invoice.journeyId) {
    const patch =
      step === "paid"
        ? { stage: "production", fulfilment_status: "paid", ...(o.orderId ? { shopify_order_id: o.orderId } : {}), ...(o.orderName ? { shopify_order_name: o.orderName } : {}) }
        : step === "in_production"
          ? { stage: "production", fulfilment_status: "in_production" }
          : { stage: "dispatch", fulfilment_status: "approved" }; // → first column of the Shipping board
    await db.from("order_journeys").update(patch).eq("id", invoice.journeyId);
  }

  let emailed = false;
  const contact = (d.contact ?? {}) as { name?: string; email?: string };
  if (o.notify && contact.email) {
    const msg = stepEmail(step, { name: stripTags(contact.name || row.client_name || ""), reference: (d.reference as string) ?? null, price: invoice.price, signedIn: Boolean(o.userId) });
    const r = await sendEmail({ to: contact.email, kind: `build_${step}`, ref: { requestId: row.id }, subject: msg.subject, html: msg.html });
    emailed = r.ok && !r.skipped;
  }
  return { ok: true, emailed };
}

/** Ask Shopify whether the invoice has been paid (for before webhooks are live). */
export async function shopifyInvoicePaid(draftGid: string): Promise<{ paid: boolean; orderId: string | null; orderName: string | null }> {
  const data = await shopifyAdminFetch<{ draftOrder: { status: string; order: { id: string; name: string; displayFinancialStatus: string } | null } | null }>(
    `query($id: ID!) { draftOrder(id: $id) { status order { id name displayFinancialStatus } } }`,
    { id: draftGid },
  );
  const order = data.draftOrder?.order ?? null;
  const paid = Boolean(order && ["PAID", "PARTIALLY_REFUNDED", "REFUNDED"].includes(order.displayFinancialStatus));
  return { paid, orderId: order ? order.id.split("/").pop() ?? null : null, orderName: order?.name ?? null };
}
