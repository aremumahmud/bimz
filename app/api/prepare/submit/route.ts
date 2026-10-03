import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

// Public: customer submits their consultation prep details.
export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { token?: string; responses?: Record<string, unknown> };
  if (!b.token) return NextResponse.json({ error: "Missing token" }, { status: 400 });
  const db = createAdminClient();
  const { data: prep } = await db.from("consultation_prep").select("id, booking_id").eq("token", b.token).maybeSingle();
  if (!prep) return NextResponse.json({ error: "Invalid link" }, { status: 404 });

  await db
    .from("consultation_prep")
    .update({ responses: b.responses ?? {}, status: "submitted", submitted_at: new Date().toISOString() })
    .eq("id", prep.id);

  // Surface the details on the booking so the consultant sees them.
  if (prep.booking_id) {
    await db.from("bookings").update({ notes: JSON.stringify(b.responses ?? {}) }).eq("id", prep.booking_id);
  }
  return NextResponse.json({ ok: true });
}
