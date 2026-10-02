import { NextResponse } from "next/server";
import { getStaffUser } from "@/lib/authz";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

// Admin-only: set a user's role (customer|staff|admin).
export async function POST(req: Request) {
  const staff = await getStaffUser();
  if (staff?.role !== "admin") return NextResponse.json({ error: "Admin only" }, { status: 403 });
  const body = (await req.json().catch(() => ({}))) as { id?: string; role?: string };
  if (!body.id || !["customer", "staff", "admin"].includes(body.role ?? "")) {
    return NextResponse.json({ error: "Invalid id/role" }, { status: 400 });
  }
  const db = createAdminClient();
  await db.from("profiles").update({ role: body.role }).eq("id", body.id);
  return NextResponse.json({ ok: true });
}
