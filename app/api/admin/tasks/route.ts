import { NextResponse } from "next/server";
import { getStaffUser } from "@/lib/authz";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

// Update a follow-up task's status (e.g. mark done).
export async function POST(req: Request) {
  const staff = await getStaffUser();
  if (!staff) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as { id?: string; status?: string };
  const allowed = ["open", "in_progress", "waiting", "done"];
  if (!b.id || !b.status || !allowed.includes(b.status)) return NextResponse.json({ error: "Invalid task/status" }, { status: 400 });
  const db = createAdminClient();
  const { error } = await db
    .from("tasks")
    .update({ status: b.status, ...(b.status === "done" ? { completed_at: new Date().toISOString() } : {}) })
    .eq("id", b.id);
  if (error) {
    // completed_at column may not exist in older schemas — retry without it.
    const { error: e2 } = await db.from("tasks").update({ status: b.status }).eq("id", b.id);
    if (e2) return NextResponse.json({ error: e2.message }, { status: 502 });
  }
  return NextResponse.json({ ok: true });
}
