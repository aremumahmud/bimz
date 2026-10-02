import { NextResponse } from "next/server";
import { getStaffUser } from "@/lib/authz";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const staff = await getStaffUser();
  if (!staff) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const chatbot = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const db = createAdminClient();
  const { data: s } = await db.from("settings").select("data").eq("id", 1).maybeSingle();
  const next = { ...((s?.data as Record<string, unknown>) ?? {}), chatbot };
  await db.from("settings").upsert({ id: 1, data: next, updated_at: new Date().toISOString() });
  return NextResponse.json({ ok: true });
}
