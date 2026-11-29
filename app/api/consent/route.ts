import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

const TYPES = new Set(["consult_fitting", "photo", "billing", "rep_authority", "cranial_prosthesis"]);

// Records a durable, append-only signed consent. The signature (typed name),
// timestamp, IP and user-agent are captured server-side and never mutated —
// unlike the mutable profile flag, this is the auditable record of record.
export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as {
    type?: string;
    signedName?: string;
    onBehalf?: string;
    bookingId?: string;
    signature?: string;
    payload?: Record<string, unknown>;
  };
  if (!b.type || !TYPES.has(b.type)) return NextResponse.json({ error: "Invalid consent type" }, { status: 400 });
  if (!b.signedName?.trim()) return NextResponse.json({ error: "A signed name is required" }, { status: 400 });
  // A drawn signature is a data URL; guard its size so an oversized payload can't be stored.
  const signature = typeof b.signature === "string" && b.signature.startsWith("data:image/") && b.signature.length < 400_000 ? b.signature : null;

  // Identify the signer from their session (null for a guest — still recorded).
  let userId: string | null = null;
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getUser();
    userId = data.user?.id ?? null;
  } catch {
    /* guest */
  }

  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || null;
  const userAgent = req.headers.get("user-agent") || null;

  const db = createAdminClient();
  const { data: row, error } = await db
    .from("consents")
    .insert({
      user_id: userId,
      booking_id: b.bookingId ?? null,
      type: b.type,
      signed_name: b.signedName.trim(),
      on_behalf: b.onBehalf?.trim() || null,
      ip,
      user_agent: userAgent,
      signature,
      payload: b.payload ?? {},
    })
    .select("id, signed_at")
    .maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 502 });
  return NextResponse.json({ ok: true, id: row?.id, signedAt: row?.signed_at });
}
