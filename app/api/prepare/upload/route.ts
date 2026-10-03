import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

// Public: a customer uploads a photo to their prep form (identified by token).
export async function POST(req: Request) {
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "Expected form data" }, { status: 400 });
  }
  const token = String(form.get("token") || "");
  const file = form.get("file");
  if (!token || !(file instanceof File) || file.size === 0) return NextResponse.json({ error: "Missing token/file" }, { status: 400 });
  if (file.size > 12 * 1024 * 1024) return NextResponse.json({ error: "Image too large (max 12MB)" }, { status: 400 });

  const db = createAdminClient();
  const { data: prep } = await db.from("consultation_prep").select("id, images").eq("token", token).maybeSingle();
  if (!prep) return NextResponse.json({ error: "Invalid link" }, { status: 404 });

  const ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
  const path = `prep/${token}/${(prep.images?.length ?? 0) + 1}-${Math.round(file.size)}.${ext}`;
  const bytes = Buffer.from(await file.arrayBuffer());
  const { error: upErr } = await db.storage.from("bimz-uploads").upload(path, bytes, { contentType: file.type || "image/jpeg", upsert: true });
  if (upErr) return NextResponse.json({ error: upErr.message }, { status: 502 });

  const { data: pub } = db.storage.from("bimz-uploads").getPublicUrl(path);
  const url = pub.publicUrl;
  await db.from("consultation_prep").update({ images: [...(prep.images ?? []), url] }).eq("id", prep.id);
  return NextResponse.json({ ok: true, url });
}
