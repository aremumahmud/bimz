import { NextResponse } from "next/server";
import { getStaffUser } from "@/lib/authz";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

// Moderate a review: publish it to the storefront or reject it.
export async function POST(req: Request) {
  const staff = await getStaffUser();
  if (!staff) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as { id?: string; status?: string };
  const allowed = ["published", "rejected", "submitted"];
  if (!b.id || !b.status || !allowed.includes(b.status)) return NextResponse.json({ error: "Invalid review/status" }, { status: 400 });
  const db = createAdminClient();
  const { error } = await db.from("reviews").update({ status: b.status }).eq("id", b.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 502 });
  return NextResponse.json({ ok: true });
}
