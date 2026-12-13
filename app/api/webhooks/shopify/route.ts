import { requestForJourney, setBuildStep } from "@/lib/buildProduction";
import { NextResponse } from "next/server";
import crypto from "crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { emit } from "@/lib/journey/events";
import { userIdFromOrder } from "@/lib/orderLink";

export const runtime = "nodejs";

// HMAC-verified Shopify webhook ingestion. Advances the journey on order/fulfil/
// deliver events (spec §23). Register topics via scripts/register-webhooks.sh.
// Webhooks created through the Admin API (scripts/register-webhooks.sh) are signed
// with the app's client secret; ones added in Shopify Admin → Notifications use the
// store's webhook signing secret. Accept either.
function verify(raw: string, hmac: string | null): boolean {
  if (!hmac) return false;
  const secrets = [process.env.SHOPIFY_APP_CLIENT_SECRET, process.env.SHOPIFY_WEBHOOK_SECRET].filter((x): x is string => Boolean(x));
  return secrets.some((secret) => {
    const digest = crypto.createHmac("sha256", secret).update(raw, "utf8").digest("base64");
    try {
      return crypto.timingSafeEqual(Buffer.from(digest), Buffer.from(hmac));
    } catch {
      return false;
    }
  });
}

async function findUserIdByEmail(email?: string): Promise<string | null> {
  const norm = email?.trim().toLowerCase();
  if (!norm) return null;
  const db = createAdminClient();
  // Exact match on the verified sign-in email (auth.users), not the editable profile copy.
  const { data } = await db.rpc("user_id_by_email", { p_email: norm });
  if (typeof data === "string") return data;
  const { data: rows } = await db.from("profiles").select("id").eq("email", norm).limit(2);
  return rows?.length === 1 ? rows[0].id : null;
}

// True if this exact Shopify delivery was already handled (replay/retry).
// Claims the id up front so concurrent re-deliveries can't both proceed.
async function alreadyProcessed(webhookId: string | null, topic: string): Promise<boolean> {
  if (!webhookId) return false; // can't dedupe without an id; fail open (rare)
  const db = createAdminClient();
  const { error } = await db.from("processed_webhooks").insert({ webhook_id: webhookId, topic });
  // Unique-violation → we've seen this delivery before.
  return !!error;
}

export async function POST(req: Request) {
  const raw = await req.text();
  const topic = req.headers.get("x-shopify-topic") || "";
  const hmac = req.headers.get("x-shopify-hmac-sha256");
  if (!verify(raw, hmac)) return NextResponse.json({ error: "Invalid HMAC" }, { status: 401 });

  let body: Record<string, unknown> = {};
  try {
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const db = createAdminClient();

  // Idempotency: a replayed/retried delivery (same webhook id) is a no-op.
  if (await alreadyProcessed(req.headers.get("x-shopify-webhook-id"), topic)) {
    return NextResponse.json({ ok: true, deduped: true });
  }

  if (topic === "orders/create" || topic === "orders/paid") {
    const orderId = String(body.id ?? "");
    const name = String(body.name ?? "");
    const email = (body.email as string) || ((body.customer as { email?: string })?.email ?? undefined);
    // The account that started the checkout (signed cart tag) wins; else match by email.
    const taggedUserId = userIdFromOrder(body.note_attributes);
    const userId = taggedUserId ?? (await findUserIdByEmail(email));
    const total = Number((body.current_total_price as string) || (body.total_price as string) || 0);
    const paid = String(body.financial_status ?? "") === "paid";

    // Link to an existing journey (from a custom draft order) or find/create one.
    // Dedupe on shopify_order_id so a create+paid pair (or any re-delivery that
    // slipped the webhook-id guard) never produces two journeys for one order.
    const draftId = (body.draft_order_id as number | undefined)?.toString();
    let journeyId: string | null = null;
    if (draftId) {
      const { data } = await db.from("order_journeys").select("id").eq("shopify_draft_order_id", draftId).maybeSingle();
      journeyId = data?.id ?? null;
    }
    if (!journeyId && orderId) {
      const { data } = await db.from("order_journeys").select("id").eq("shopify_order_id", orderId).maybeSingle();
      journeyId = data?.id ?? null;
    }
    if (journeyId) {
      await db.from("order_journeys").update({ shopify_order_id: orderId, shopify_order_name: name, ...(taggedUserId ? { user_id: taggedUserId } : {}) }).eq("id", journeyId);
    } else {
      const { data } = await db
        .from("order_journeys")
        .insert({
          user_id: userId,
          shopify_order_id: orderId,
          shopify_order_name: name,
          final_price: total,
          price_source: "customer_selected",
          stage: "payment",
          fulfilment_status: "confirmed",
        })
        .select("id")
        .maybeSingle();
      journeyId = data?.id ?? null;
    }

    // Only kick off supplier fulfilment once the order is actually PAID — never
    // start production on a pending/unpaid order. Guard against a second emit by
    // checking the journey isn't already past the payment stage.
    // Custom builds go to production (Paid → In production → Made), not to a supplier.
    const { data: jj } = journeyId ? await db.from("order_journeys").select("price_source").eq("id", journeyId).maybeSingle() : { data: null };
    if (paid && journeyId && jj?.price_source === "custom_quote") {
      const reqRow = await requestForJourney(db, journeyId);
      if (reqRow) await setBuildStep(db, reqRow, "paid", { by: "Shopify", notify: true, orderId, orderName: name, userId });
    } else if (paid && journeyId) {
      const { data: j } = await db.from("order_journeys").select("fulfilment_status").eq("id", journeyId).maybeSingle();
      if (j?.fulfilment_status === "confirmed") {
        await db.from("order_journeys").update({ stage: "supplier" }).eq("id", journeyId);
        await emit("order.created", { userId, orderJourneyId: journeyId, payload: { orderId, name } });
      }
    }
  } else if (topic === "orders/fulfilled" || topic === "fulfillments/update") {
    const orderId = String(body.order_id ?? body.id ?? "");
    const { data: j } = await db.from("order_journeys").select("id, user_id").eq("shopify_order_id", orderId).maybeSingle();
    const status = String((body.shipment_status as string) || (body.status as string) || "");
    if (j && (status === "delivered" || topic === "orders/fulfilled")) {
      await emit(status === "delivered" ? "shipment.delivered" : "shipment.dispatched", {
        userId: j.user_id,
        orderJourneyId: j.id,
        payload: { deliveredAt: status === "delivered" ? new Date().toISOString() : undefined },
      });
    }
  }

  return NextResponse.json({ ok: true });
}
