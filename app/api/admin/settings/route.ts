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
  const { data: cur } = await db.from("settings").select("data").eq("id", 1).maybeSingle();
  const existing = (cur?.data as Record<string, unknown>) ?? {};
  // Keys owned by other screens/systems are never overwritten from this form.
  const { mcp: _ignoredMcp, chatbot: _ignoredChatbot, ...incoming } = body.data as Record<string, unknown>;
  void _ignoredMcp;
  void _ignoredChatbot;
  const next = { ...existing, ...incoming, mcp: existing.mcp, chatbot: existing.chatbot };
  await db.from("settings").upsert({ id: 1, data: next, updated_at: new Date().toISOString() });
  return NextResponse.json({ ok: true });
}
