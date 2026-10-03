import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

// Load a saved build by its share code (cross-device resume). Returns only the
// non-sensitive selections/estimate — no customer PII — so it's safe to resume
// from any device holding the code.
export async function GET(req: Request) {
  const code = new URL(req.url).searchParams.get("code")?.trim();
  if (!code) return NextResponse.json({ error: "Missing code" }, { status: 400 });
  const db = createAdminClient();
  const { data } = await db.from("custom_builds").select("selections, estimate").eq("share_code", code).maybeSingle();
  if (!data) return NextResponse.json({ error: "Build not found" }, { status: 404 });
  return NextResponse.json({ selections: data.selections, estimate: data.estimate });
}
