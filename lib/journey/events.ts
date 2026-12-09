import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import type { JourneyEventType } from "./stages";
import { sendOrderConfirmation, sendDispatchEmail, sendReviewRequest } from "./notify";

type Ctx = {
  userId?: string | null;
  orderJourneyId?: string | null;
  payload?: Record<string, unknown>;
};

/**
 * Emit a journey event: log it to `events`, then run its handler synchronously.
 * This is the lightweight event bus (spec §23) — no external queue needed.
 * Uses the service-role client, so callers must be trusted server code.
 */
export async function emit(type: JourneyEventType, ctx: Ctx = {}): Promise<void> {
  const db = createAdminClient();
  await db.from("events").insert({
    type,
    user_id: ctx.userId ?? null,
    order_journey_id: ctx.orderJourneyId ?? null,
    payload: ctx.payload ?? {},
  });
  try {
    await handleEvent(type, ctx);
  } catch (e) {
    // A handler failure must stay visible but not lose the event.
    await db.from("events").insert({
      type: "handler.failed" as JourneyEventType,
      user_id: ctx.userId ?? null,
      order_journey_id: ctx.orderJourneyId ?? null,
      payload: { of: type, error: String(e) },
    });
  }
}

async function handleEvent(type: JourneyEventType, ctx: Ctx): Promise<void> {
  const db = createAdminClient();
  const j = ctx.orderJourneyId ?? null;

  // Resolve the customer from the journey when the emitter didn't supply one,
  // so customer emails fire regardless of the call site.
  let userId = ctx.userId ?? null;
  if (!userId && j) {
    const { data } = await db.from("order_journeys").select("user_id").eq("id", j).maybeSingle();
    userId = data?.user_id ?? null;
  }
  ctx = { ...ctx, userId };

  switch (type) {
    case "consultation.booked": {
      // Preparing the AI brief is added in the AI phase; create a prep task now.
      await db.from("tasks").insert({
        order_journey_id: j,
        user_id: ctx.userId ?? null,
        type: "consultation_brief",
        title: "Prepare consultation brief",
        status: "open",
        waiting_on: "staff",
        priority: "attention",
        payload: ctx.payload ?? {},
      });
      break;
    }

    case "order.created": {
      // Paid. Bimz makes consultation pieces in-house (Paid → In production →
      // Made → Shipping); ready-made shop pieces ship from stock straight to
      // the Shipping board. No outside supplier step.
      if (j) {
        const { data: oj } = await db.from("order_journeys").select("specification_id, consultation_id, price_source").eq("id", j).maybeSingle();
        const madeHere = Boolean(oj?.specification_id || oj?.consultation_id) || oj?.price_source === "consultant_adjusted";
        if (madeHere) {
          await db.from("order_journeys").update({ fulfilment_status: "paid", stage: "production" }).eq("id", j);
          await db.from("tasks").insert({ order_journey_id: j, type: "start_production", title: "Start production", status: "open", waiting_on: "staff", priority: "attention" });
        } else {
          await db.from("order_journeys").update({ fulfilment_status: "approved", stage: "dispatch" }).eq("id", j);
          await db.from("tasks").insert({ order_journey_id: j, type: "pack_and_ship", title: "Pack and ship", status: "open", waiting_on: "staff", priority: "attention" });
        }
      }
      // Confirmation email to the customer.
      await sendOrderConfirmation(db, ctx.userId ?? null, (ctx.payload?.name as string) ?? undefined);
      break;
    }

    case "supplier.confirmation.missing": {
      await db.from("tasks").insert({
        order_journey_id: j,
        type: "supplier_followup",
        title: "Supplier confirmation overdue — follow up",
        status: "open",
        waiting_on: "staff",
        priority: "critical",
        payload: ctx.payload ?? {},
      });
      break;
    }

    case "supplier.confirmed": {
      if (j) await db.from("order_journeys").update({ fulfilment_status: "supplier_confirmed" }).eq("id", j);
      break;
    }

    case "product.received": {
      if (j) {
        await db.from("order_journeys").update({ fulfilment_status: "quality_check", stage: "quality" }).eq("id", j);
        await db.from("quality_checks").insert({ order_journey_id: j, checklist: {} });
        await db.from("tasks").insert({
          order_journey_id: j,
          type: "quality_check",
          title: "Perform quality check",
          status: "open",
          waiting_on: "staff",
          priority: "attention",
        });
      }
      break;
    }

    case "quality.approved": {
      if (j) await db.from("order_journeys").update({ fulfilment_status: "ready_for_dispatch", stage: "dispatch" }).eq("id", j);
      break;
    }

    case "shipment.dispatched": {
      if (j) {
        await db.from("order_journeys").update({ fulfilment_status: "dispatched", stage: "dispatch" }).eq("id", j);
        const { data: ship } = await db
          .from("shipments")
          .select("carrier, tracking_number")
          .eq("order_journey_id", j)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        await sendDispatchEmail(db, ctx.userId ?? null, { carrier: ship?.carrier, tracking: ship?.tracking_number });
      }
      break;
    }

    case "shipment.delivered": {
      // Schedule the 5-day aftercare check-in from the confirmed delivery date (spec §16).
      if (j) {
        const deliveredAt = (ctx.payload?.deliveredAt as string) || new Date().toISOString();
        await db
          .from("order_journeys")
          .update({ fulfilment_status: "delivered", stage: "delivery", delivered_at: deliveredAt })
          .eq("id", j);
        const base = new Date(deliveredAt).getTime();
        const day5 = new Date(base + 5 * 24 * 60 * 60 * 1000).toISOString();
        const day7 = new Date(base + 7 * 24 * 60 * 60 * 1000).toISOString();
        // Day-5 check-in + a single day-7 reminder (the reminder is skipped at send
        // time if the customer has already responded or opted out).
        await db.from("aftercare").insert([
          { order_journey_id: j, user_id: ctx.userId ?? null, type: "check_in", scheduled_for: day5, status: "scheduled" },
          { order_journey_id: j, user_id: ctx.userId ?? null, type: "reminder", scheduled_for: day7, status: "scheduled" },
        ]);
        // "It's arrived" email (care, aftercare and a review invite) — unless staff chose not to email.
        if (ctx.payload?.notify !== false) await sendReviewRequest(db, ctx.userId ?? null, j);
      }
      break;
    }

    case "aftercare.response.received": {
      // Flag for staff triage; a reported issue is critical, a happy note is routine.
      const isIssue = (ctx.payload?.sentiment as string) === "issue";
      await db.from("tasks").insert({
        order_journey_id: j,
        user_id: ctx.userId ?? null,
        type: "aftercare_triage",
        title: isIssue ? "Aftercare: customer reported an issue" : "Review aftercare response",
        status: "open",
        waiting_on: "staff",
        priority: isIssue ? "critical" : "attention",
        payload: ctx.payload ?? {},
      });
      break;
    }

    default:
      // specification.confirmed / consultation.completed / maintenance.* — logged only for now.
      break;
  }
}
