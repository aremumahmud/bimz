import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

// Public review submission (token-gated, no auth). Keeps status 'submitted' so
// staff moderate before it shows as 'published' on the site.
export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { token?: string; rating?: number; body?: string; name?: string; imageUrl?: string };
  const token = b.token?.trim();
  const rating = Math.min(5, Math.max(1, Math.round(Number(b.rating) || 0)));
  if (!token) return NextResponse.json({ error: "Missing token" }, { status: 400 });
  if (!rating) return NextResponse.json({ error: "Please choose a rating" }, { status: 400 });

  const db = createAdminClient();
  const { data: review } = await db.from("reviews").select("id, status").eq("token", token).maybeSingle();
  if (!review) return NextResponse.json({ error: "Invalid link" }, { status: 404 });

  const { error } = await db
    .from("reviews")
    .update({
      rating,
      body: (b.body ?? "").slice(0, 2000),
      name: b.name?.slice(0, 120) || undefined,
      image_url: b.imageUrl || null,
      status: "submitted",
      submitted_at: new Date().toISOString(),
    })
    .eq("token", token);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
