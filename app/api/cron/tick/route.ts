import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { emit } from "@/lib/journey/events";
import { sendEmail, emailShell } from "@/lib/email/resend";
import { siteUrl } from "@/lib/journey/notify";

export const runtime = "nodejs";

// Time-based triggers (spec §23). Hit by a scheduler (Vercel Cron / external)
// with header `x-cron-secret: $CRON_SECRET`. Idempotent per row (flags on send).
export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET;
  const given = Buffer.from(req.headers.get("x-cron-secret") || "");
  const want = Buffer.from(secret || "");
  if (!secret || given.length !== want.length || !timingSafeEqual(given, want)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const db = createAdminClient();
  const nowISO = new Date().toISOString();
  const result = { checkinsSent: 0, remindersSent: 0, supplierFollowups: 0, failures: 0 };

  // 1) Aftercare check-ins + day-7 reminders that are due and not yet sent.
  const { data: due } = await db
    .from("aftercare")
    .select("id, user_id, order_journey_id, type, token, opted_out, responded_at")
    .eq("status", "scheduled")
    .in("type", ["check_in", "reminder"])
    .lte("scheduled_for", nowISO)
    .limit(100);

  for (const a of due ?? []) {
    // The day-7 reminder is skipped if the customer already responded or opted out
    // to EITHER aftercare row for this order (single, respectful nudge).
    if (a.type === "reminder") {
      const { data: siblings } = await db
        .from("aftercare")
        .select("responded_at, opted_out")
        .eq("order_journey_id", a.order_journey_id);
      const answered = (siblings ?? []).some((s) => s.responded_at || s.opted_out);
      if (answered) {
        await db.from("aftercare").update({ status: "skipped" }).eq("id", a.id);
        continue;
      }
    }

    let email: string | undefined;
    let fullName: string | undefined;
    if (a.user_id) {
      const { data: p } = await db.from("profiles").select("email, full_name").eq("id", a.user_id).maybeSingle();
      email = p?.email ?? undefined;
      fullName = p?.full_name ?? undefined;
    }

    if (!email) {
      // No address → can't send. Leave visible as 'no_contact' rather than a false 'sent'.
      await db.from("aftercare").update({ status: "no_contact" }).eq("id", a.id);
      continue;
    }

    const link = `${siteUrl()}/aftercare/${a.token}`;
    const isReminder = a.type === "reminder";
    const r = await sendEmail({
      to: email,
      kind: isReminder ? "aftercare_reminder" : "aftercare_checkin",
      ref: { aftercareId: a.id, orderJourneyId: a.order_journey_id },
      subject: isReminder ? "Just checking in on your Bimz piece" : "How are you getting on with your Bimz piece?",
      html: emailShell(
        `Hi ${(fullName?.split(" ")[0] ?? "there").replace(/[^\p{L}\p{N} .'-]/gu, "")},`,
        `<p>${isReminder ? "We didn't hear back and wanted to gently check in — how are you getting on with your new wig?" : "We wanted to check in and see how you're getting on with your new wig."}</p>
         <p>It takes a few seconds to let us know:</p>
         <p><a href="${link}" style="display:inline-block;background:#1B0E17;color:#fff;text-decoration:none;padding:12px 22px;border-radius:999px;font-family:Arial,sans-serif;font-size:14px;font-weight:bold">Share how it's going</a></p>
         <p style="font-size:13px;color:#9a93a3">Or just reply to this email — we read every one.</p>`,
      ),
    });

    if (r.ok) {
      // Mark sent ONLY on a real success (failures stay 'scheduled' to retry, and
      // are recorded in email_log for visibility).
      await db.from("aftercare").update({ status: "sent", sent_at: nowISO }).eq("id", a.id);
      if (isReminder) result.remindersSent++;
      else result.checkinsSent++;
    } else {
      result.failures++;
    }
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
