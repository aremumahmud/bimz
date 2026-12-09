import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { UPLOAD_BUCKET, signUploadPath } from "@/lib/supabase/storage";

export const runtime = "nodejs";

const IMAGE_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic", "image/heif": "heif" };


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
  if ((prep.images?.length ?? 0) >= 10) return NextResponse.json({ error: "That's the maximum number of photos (10)." }, { status: 400 });

  const ext = IMAGE_TYPES[file.type];
  if (!ext) return NextResponse.json({ error: "Please upload a JPG, PNG, WebP or HEIC photo." }, { status: 400 });
  const path = `prep/${token}/${(prep.images?.length ?? 0) + 1}-${Math.round(file.size)}.${ext}`;
  const bytes = Buffer.from(await file.arrayBuffer());
  const { error: upErr } = await db.storage.from(UPLOAD_BUCKET).upload(path, bytes, { contentType: file.type, upsert: true });
  if (upErr) return NextResponse.json({ error: "Upload failed — please try again." }, { status: 502 });

  // Store the private storage PATH (not a public URL). Return a short-lived signed
  // URL only for the customer's immediate on-page preview.
  await db.from("consultation_prep").update({ images: [...(prep.images ?? []), path] }).eq("id", prep.id);
  const url = await signUploadPath(path, 60 * 10);
  return NextResponse.json({ ok: true, url });
}
