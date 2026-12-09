import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

const IMAGE_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic", "image/heif": "heif" };


// Public: a customer attaches a photo to their review (identified by the review
// token). Stored in the PUBLIC reviews bucket — a testimonial photo the customer
// is choosing to share, unlike private medical/consult uploads.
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
  const { data: review } = await db.from("reviews").select("id, status").eq("token", token).maybeSingle();
  if (!review) return NextResponse.json({ error: "Invalid link" }, { status: 404 });
  if (review.status !== "requested") return NextResponse.json({ error: "This review has already been sent" }, { status: 409 });

  const ext = IMAGE_TYPES[file.type];
  if (!ext) return NextResponse.json({ error: "Please upload a JPG, PNG, WebP or HEIC photo." }, { status: 400 });
  const path = `reviews/${token}.${ext}`;
  const bytes = Buffer.from(await file.arrayBuffer());
  const { error: upErr } = await db.storage.from("bimz-reviews").upload(path, bytes, { contentType: file.type, upsert: true });
  if (upErr) return NextResponse.json({ error: "Upload failed — please try again." }, { status: 502 });
  const { data: pub } = db.storage.from("bimz-reviews").getPublicUrl(path);
  return NextResponse.json({ ok: true, url: pub.publicUrl });
}
