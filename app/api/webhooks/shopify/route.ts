import { NextResponse } from "next/server";
import crypto from "crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { emit } from "@/lib/journey/events";

export const runtime = "nodejs";

// HMAC-verified Shopify webhook ingestion. Advances the journey on order/fulfil/
// deliver events (spec §23). Register topics via scripts/register-webhooks.sh.
function verify(raw: string, hmac: string | null): boolean {
  const secret = process.env.SHOPIFY_WEBHOOK_SECRET;
  if (!secret || !hmac) return false;
  const digest = crypto.createHmac("sha256", secret).update(raw, "utf8").digest("base64");
  try {
    return crypto.timingSafeEqual(Buffer.from(digest), Buffer.from(hmac));
  } catch {
    return false;
  }
}

async function findUserIdByEmail(email?: string): Promise<string | null> {
  if (!email) return null;
  const db = createAdminClient();
  const { data } = await db.from("profiles").select("id").eq("email", email).maybeSingle();
  return data?.id ?? null;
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

  if (topic === "orders/create") {
    const orderId = String(body.id ?? "");
    const name = String(body.name ?? "");
    const email = (body.email as string) || ((body.customer as { email?: string })?.email ?? undefined);
    const userId = await findUserIdByEmail(email);
    const total = Number((body.current_total_price as string) || (body.total_price as string) || 0);

    // Link to an existing journey (from a custom draft order) or create a fresh one.
    const draftId = (body.draft_order_id as number | undefined)?.toString();
    let journeyId: string | null = null;
    if (draftId) {
      const { data } = await db.from("order_journeys").select("id").eq("shopify_draft_order_id", draftId).maybeSingle();
      journeyId = data?.id ?? null;
    }
    if (journeyId) {
      await db.from("order_journeys").update({ shopify_order_id: orderId, shopify_order_name: name, stage: "supplier" }).eq("id", journeyId);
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
    await emit("order.created", { userId, orderJourneyId: journeyId, payload: { orderId, name } });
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
