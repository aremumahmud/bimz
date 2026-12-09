import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { sendEmail } from "@/lib/email/resend";
import { customerContact } from "@/lib/journey/notify";
import { productionEmail } from "@/lib/buildProduction";

/* Consultation orders are made in-house: Paid → In production → Made (which
   puts them on the Shipping board as "Ready to pack"). Shared by the order
   page, the custom-build pipeline board and Bimz AI moves. */

export type OrderStep = "in_production" | "produced";
export type OrderStepResult = { ok: true; emailed: boolean } | { ok: false; error: string; code: number };

/** Board column for a consultation order's fulfilment status (custom-build board), or null if it isn't in production stages. */
export function productionColumnFor(fulfilment: string, hasInvoice: boolean): string | null {
  if (fulfilment === "confirmed") return hasInvoice ? "invoiced" : null;
  if (fulfilment === "paid") return "paid";
  if (fulfilment === "in_production") return "in_production";
  if (fulfilment === "approved" || fulfilment === "ready_for_dispatch") return "produced";
  return null;
}

export async function advanceOrderProduction(
  db: SupabaseClient,
  journeyId: string,
  step: OrderStep,
  o: { by: string | null; notify: boolean },
): Promise<OrderStepResult> {
  const { data: j } = await db.from("order_journeys").select("id, user_id, fulfilment_status, price_source").eq("id", journeyId).maybeSingle();
  if (!j) return { ok: false, code: 404, error: "Order not found." };
  if (j.price_source === "custom_quote") return { ok: false, code: 409, error: "Custom builds are run from the build request page." };
  const from = step === "in_production" ? "paid" : "in_production";
  if (j.fulfilment_status === (step === "in_production" ? "in_production" : "approved")) return { ok: true, emailed: false };
  if (j.fulfilment_status !== from) {
    return { ok: false, code: 409, error: step === "in_production" ? (j.fulfilment_status === "confirmed" ? "This order hasn't been paid yet." : "This order isn't waiting to start production.") : "Start production first." };
  }
  const now = new Date().toISOString();
  const to = step === "in_production" ? { fulfilment_status: "in_production", stage: "production", updated_at: now } : { fulfilment_status: "approved", stage: "dispatch", updated_at: now };
  const { data: done } = await db.from("order_journeys").update(to).eq("id", j.id).eq("fulfilment_status", from).select("id");
  if (!done?.length) return { ok: false, code: 409, error: "This order just changed — refresh and try again." };
  await db.from("events").insert({ type: step === "in_production" ? "production.started" : "production.made", user_id: j.user_id ?? null, order_journey_id: j.id, payload: { by: o.by } });
  await db.from("tasks").update({ status: "done" }).eq("order_journey_id", j.id).eq("type", "start_production").neq("status", "done");
  if (step === "produced") await db.from("tasks").insert({ order_journey_id: j.id, type: "pack_and_ship", title: "Pack and ship", status: "open", waiting_on: "staff", priority: "attention" });

  let emailed = false;
  if (o.notify) {
    const contact = await customerContact(db, j.user_id as string | null, j.id);
    if (contact?.email) {
      const msg = productionEmail(step, contact.firstName);
      const r = await sendEmail({ to: contact.email, kind: `order_${step}`, ref: { journeyId: j.id }, subject: msg.subject, html: msg.html });
      emailed = r.ok && !r.skipped;
    }
  }
  return { ok: true, emailed };
}
