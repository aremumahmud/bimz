import { NextResponse } from "next/server";
import { getStaffUser } from "@/lib/authz";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendEmail, emailShell } from "@/lib/email/resend";

export const runtime = "nodejs";

// Decide an approval. On approve of a supplier/customer message, actually send it
// (Resend) — this is the point where a human-approved communication goes out.
export async function POST(req: Request) {
  const staff = await getStaffUser();
  if (!staff) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as { id?: string; decision?: string };
  if (!body.id || !["approved", "rejected"].includes(body.decision ?? "")) {
    return NextResponse.json({ error: "Invalid id/decision" }, { status: 400 });
  }
  const db = createAdminClient();
  const { data: appr } = await db.from("approvals").select("id, type, payload").eq("id", body.id).maybeSingle();
  if (!appr) return NextResponse.json({ error: "Not found" }, { status: 404 });

  if (body.decision === "approved") {
    const args = ((appr.payload as { args?: Record<string, unknown> })?.args ?? appr.payload) as Record<string, unknown>;
    const to = (args.to as string) || (args.supplierEmail as string) || (args.email as string);
    if (to && typeof args.subject === "string" && typeof args.body === "string") {
      await sendEmail({ to, subject: args.subject, html: emailShell(args.subject, `<p>${(args.body as string).replace(/\n/g, "<br/>")}</p>`) });
    }
  }

  await db
    .from("approvals")
    .update({ status: body.decision, decided_by: staff.id, decided_at: new Date().toISOString() })
    .eq("id", body.id);
  return NextResponse.json({ ok: true });
}
