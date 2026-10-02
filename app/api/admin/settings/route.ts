import { NextResponse } from "next/server";
import { getStaffUser } from "@/lib/authz";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const staff = await getStaffUser();
  if (!staff) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as { data?: Record<string, unknown> };
  if (!body.data) return NextResponse.json({ error: "Missing data" }, { status: 400 });
  const db = createAdminClient();
  await db.from("settings").upsert({ id: 1, data: body.data, updated_at: new Date().toISOString() });
  return NextResponse.json({ ok: true });
}
