import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import type { JourneyEventType } from "./stages";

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
      // Kick off supplier fulfilment.
      if (j) {
        await db.from("order_journeys").update({ fulfilment_status: "supplier_pending", stage: "supplier" }).eq("id", j);
        const { data: task } = await db
          .from("supplier_tasks")
          .insert({ order_journey_id: j, type: "confirm_order", status: "pending_supplier" })
          .select("id")
          .maybeSingle();
        await db.from("tasks").insert({
          order_journey_id: j,
          type: "supplier_confirmation",
          title: "Await supplier confirmation",
          status: "waiting",
          waiting_on: "supplier",
          priority: "attention",
          payload: { supplier_task_id: task?.id },
        });
      }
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
      if (j) await db.from("order_journeys").update({ fulfilment_status: "dispatched", stage: "dispatch" }).eq("id", j);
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
        const scheduledFor = new Date(new Date(deliveredAt).getTime() + 5 * 24 * 60 * 60 * 1000).toISOString();
        await db.from("aftercare").insert({
          order_journey_id: j,
          user_id: ctx.userId ?? null,
          type: "check_in",
          scheduled_for: scheduledFor,
          status: "scheduled",
        });
      }
      break;
    }

    case "aftercare.response.received": {
      // Classification is added in the AI phase; create a triage task now.
      await db.from("tasks").insert({
        order_journey_id: j,
        user_id: ctx.userId ?? null,
        type: "aftercare_triage",
        title: "Review aftercare response",
        status: "open",
        waiting_on: "staff",
        priority: "attention",
        payload: ctx.payload ?? {},
      });
      break;
    }

    default:
      // specification.confirmed / consultation.completed / maintenance.* — logged only for now.
      break;
  }
}
