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
  if (review.status !== "requested") return NextResponse.json({ error: "This review has already been sent — thank you!" }, { status: 409 });
  const ownImage = (u: unknown) => {
    if (typeof u !== "string" || !u) return null;
    const pub = db.storage.from("bimz-reviews").getPublicUrl(`reviews/${token}`).data.publicUrl;
    return u.startsWith(pub) ? u : null;
  };

  const { error } = await db
    .from("reviews")
    .update({
      rating,
      body: (b.body ?? "").slice(0, 2000),
      name: b.name?.slice(0, 120) || undefined,
      image_url: ownImage(b.imageUrl),
      status: "submitted",
      submitted_at: new Date().toISOString(),
    })
    .eq("token", token)
    .eq("status", "requested");
  if (error) return NextResponse.json({ error: "Couldn't save your review — please try again." }, { status: 500 });
  return NextResponse.json({ ok: true });
}
