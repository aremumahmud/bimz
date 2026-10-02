import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { emit } from "@/lib/journey/events";
import { sendEmail, emailShell } from "@/lib/email/resend";

export const runtime = "nodejs";

// Time-based triggers (spec §23). Hit by a scheduler (Vercel Cron / external)
// with header `x-cron-secret: $CRON_SECRET`. Idempotent per row (flags on send).
export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("x-cron-secret") !== secret) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const db = createAdminClient();
  const nowISO = new Date().toISOString();
  const result = { checkinsSent: 0, supplierFollowups: 0 };

  // 1) Aftercare check-ins that are due and not yet sent.
  const { data: due } = await db
    .from("aftercare")
    .select("id, user_id, order_journey_id, type")
    .eq("status", "scheduled")
    .eq("type", "check_in")
    .lte("scheduled_for", nowISO)
    .limit(50);
  for (const a of due ?? []) {
    let email: string | undefined;
    if (a.user_id) {
      const { data: p } = await db.from("profiles").select("email, full_name").eq("id", a.user_id).maybeSingle();
      email = p?.email ?? undefined;
      if (email) {
        await sendEmail({
          to: email,
          subject: "How are you getting on with your Bimz piece?",
          html: emailShell(
            `Hi ${p?.full_name?.split(" ")[0] ?? "there"},`,
            `<p>We wanted to check in and see how you're getting on with your new wig.</p>
             <p>How is the fit and overall experience? Just reply to this email — we read every one.</p>
             <p>With care,<br/>Bimpe &amp; the Bimz Hair team</p>`,
          ),
        });
      }
    }
    await db.from("aftercare").update({ status: "sent", sent_at: nowISO }).eq("id", a.id);
    result.checkinsSent++;
  }

  // 2) Supplier confirmations overdue → flag for follow-up.
  const { data: overdue } = await db
    .from("supplier_tasks")
    .select("id, order_journey_id")
    .eq("status", "pending_supplier")
    .lt("due_at", nowISO)
    .limit(50);
  for (const t of overdue ?? []) {
    await emit("supplier.confirmation.missing", {
      orderJourneyId: t.order_journey_id,
      payload: { supplier_task_id: t.id },
    });
    await db.from("supplier_tasks").update({ status: "contacted" }).eq("id", t.id);
    result.supplierFollowups++;
  }

  return NextResponse.json({ ok: true, ...result });
}
