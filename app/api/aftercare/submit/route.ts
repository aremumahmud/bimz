import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { emit } from "@/lib/journey/events";

export const runtime = "nodejs";

// Public: a customer responds to the aftercare check-in (token-gated). Saves the
// response, flags issues for staff (via the aftercare.response.received task),
// and honours an opt-out so no further reminders are sent.
export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { token?: string; sentiment?: string; body?: string; optOut?: boolean };
  const token = b.token?.trim();
  if (!token) return NextResponse.json({ error: "Missing token" }, { status: 400 });

  const db = createAdminClient();
  const { data: row } = await db.from("aftercare").select("id, order_journey_id, user_id").eq("token", token).maybeSingle();
  if (!row) return NextResponse.json({ error: "Invalid link" }, { status: 404 });

  const sentiment = b.sentiment === "issue" ? "issue" : b.sentiment === "good" ? "good" : null;
  const nowISO = new Date().toISOString();
  await db
    .from("aftercare")
    .update({
      response: (b.body ?? "").slice(0, 2000) || null,
      classification: sentiment,
      responded_at: nowISO,
      opted_out: !!b.optOut,
      status: "responded",
    })
    .eq("token", token);

  // Mark the sibling rows responded too, so the day-7 reminder is suppressed.
  await db.from("aftercare").update({ responded_at: nowISO }).eq("order_journey_id", row.order_journey_id).is("responded_at", null);

  // Flag for staff triage (the handler creates the task); issues get priority.
  await emit("aftercare.response.received", {
    userId: row.user_id,
    orderJourneyId: row.order_journey_id,
    payload: { sentiment, body: b.body ?? "", aftercareId: row.id },
  });

  return NextResponse.json({ ok: true });
}
