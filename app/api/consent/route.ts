import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendEmail } from "@/lib/email/resend";
import { emailShell } from "@/lib/email/template";
import { siteUrl } from "@/lib/journey/notify";

export const runtime = "nodejs";

const TYPES = new Set(["consult_fitting", "photo", "billing", "rep_authority", "cranial_prosthesis", "disclosure"]);
const BIMZ_INBOX = process.env.BIMZ_REQUESTS_EMAIL || "hello@bimzhair.com";
const NOTIFY: Record<string, string> = { billing: "Insurance billing form signed", disclosure: "Health information disclosure authorization signed", cranial_prosthesis: "Cranial prosthesis consent signed" };
const esc = (v: unknown) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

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
    /** the signer's email, so staff can match guest consents to their booking */
    email?: string;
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
      payload: { ...(b.payload ?? {}), email: typeof b.email === "string" ? b.email.trim().toLowerCase().slice(0, 200) || null : null },
    })
    .select("id, signed_at")
    .maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 502 });

  // Let Bimz know about forms that need action. No form details in the email (they can include
  // insurance and health information) — only a link to the admin.
  if (NOTIFY[b.type]) {
    await sendEmail({
      to: BIMZ_INBOX,
      kind: `consent_${b.type}`,
      ref: { consentId: row?.id },
      subject: `${NOTIFY[b.type]} — ${b.signedName.trim()}`,
      html: emailShell(
        NOTIFY[b.type],
        `<p><b>${esc(b.signedName.trim())}</b>${b.email ? ` (${esc(b.email)})` : ""} signed this form${userId ? "" : " as a guest"}.</p>
         <p style="margin:18px 0 6px"><a href="${esc(siteUrl())}/admin/consultations" style="display:inline-block;background:#1B0E17;color:#fff;text-decoration:none;padding:12px 22px;border-radius:999px;font-family:Arial,sans-serif;font-size:14px;font-weight:bold">View in Admin</a></p>
         <p style="font-size:13px;color:#8a8392">The details are kept in the admin only, as they may include insurance or health information.</p>`,
      ),
    }).catch(() => undefined);
  }
  return NextResponse.json({ ok: true, id: row?.id, signedAt: row?.signed_at });
}
