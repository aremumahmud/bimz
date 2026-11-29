import { NextResponse } from "next/server";
import { getStaffUser } from "@/lib/authz";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

const TYPES = new Set(["medical_assessment", "wig_order"]);
const okSig = (s: unknown) => (typeof s === "string" && s.startsWith("data:image/") && s.length < 400_000 ? s : null);

// Save a staff-completed clinical form (Medical History Assessment / Custom Wig
// Order & Measurement). Staff-only. Signatures are drawn images (PNG data URLs),
// size-guarded. The structured answers live in `data`.
export async function POST(req: Request) {
  const staff = await getStaffUser();
  if (!staff) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as {
    type?: string;
    clientName?: string;
    clientUserId?: string;
    bookingId?: string;
    data?: Record<string, unknown>;
    clientSignature?: string;
    specialistSignature?: string;
  };
  if (!b.type || !TYPES.has(b.type)) return NextResponse.json({ error: "Invalid form type" }, { status: 400 });

  const db = createAdminClient();
  const { data: row, error } = await db
    .from("form_submissions")
    .insert({
      type: b.type,
      client_name: b.clientName?.trim() || null,
      client_user_id: b.clientUserId || null,
      booking_id: b.bookingId || null,
      data: b.data ?? {},
      client_signature: okSig(b.clientSignature),
      specialist_signature: okSig(b.specialistSignature),
      created_by: staff.id,
    })
    .select("id, created_at")
    .maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 502 });
  return NextResponse.json({ ok: true, id: row?.id, createdAt: row?.created_at });
}

// List recent submissions (optionally filtered by type) for the admin index.
export async function GET(req: Request) {
  const staff = await getStaffUser();
  if (!staff) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const type = new URL(req.url).searchParams.get("type");
  const db = createAdminClient();
  let q = db.from("form_submissions").select("id, type, client_name, created_at").order("created_at", { ascending: false }).limit(100);
  if (type && TYPES.has(type)) q = q.eq("type", type);
  const { data, error } = await q;
  if (error) return NextResponse.json({ error: error.message }, { status: 502 });
  return NextResponse.json({ ok: true, submissions: data ?? [] });
}
