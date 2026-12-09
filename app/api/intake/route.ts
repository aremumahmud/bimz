import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendEmail } from "@/lib/email/resend";
import { emailShell } from "@/lib/email/template";
import { siteUrl } from "@/lib/journey/notify";
import { sanitizeIntake } from "@/lib/intakeFields";

export const runtime = "nodejs";

/* Pre-consultation intake submission (guests and signed-in clients).
   Saves the answers + the client's acknowledgments (incl. the time they
   acknowledged receiving the Notice of Privacy Practices) as a staff-only
   record (form_submissions, type "intake"), linked to their latest booking
   when we can find it, then emails the Bimz inbox a notice. The email holds
   NO health answers — only a link to the admin, where they're behind sign-in. */

const BIMZ_INBOX = process.env.BIMZ_REQUESTS_EMAIL || "hello@bimzhair.com";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const esc = (v: unknown) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as {
    profile?: Record<string, unknown>;
    acks?: { privacy?: boolean; privacyAt?: string; healthUse?: boolean | null; accuracy?: boolean };
  } | null;
  if (!body) return NextResponse.json({ error: "Invalid request." }, { status: 400 });

  const answers = sanitizeIntake(body.profile);
  const acks = body.acks ?? {};
  const name = typeof answers.fullName === "string" ? answers.fullName : "";
  const email = typeof answers.email === "string" ? answers.email.toLowerCase() : "";

  if (name.length < 2 || !EMAIL_RE.test(email)) {
    return NextResponse.json({ error: "Please add your name and a valid email before sending." }, { status: 422 });
  }
  if (acks.privacy !== true || acks.accuracy !== true) {
    return NextResponse.json({ error: "Please confirm the required acknowledgments before sending." }, { status: 422 });
  }

  let userId: string | null = null;
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getUser();
    userId = data.user?.id ?? null;
  } catch {
    userId = null;
  }

  const db = createAdminClient();
  const submittedAt = new Date().toISOString();
  const privacyAt = typeof acks.privacyAt === "string" && !Number.isNaN(Date.parse(acks.privacyAt)) ? acks.privacyAt : submittedAt;

  // Link to the client's latest open booking (by account, else by email).
  let bookingId: string | null = null;
  try {
    let q = db.from("bookings").select("id, status").neq("status", "cancelled").order("created_at", { ascending: false }).limit(1);
    q = userId ? q.eq("user_id", userId) : q.ilike("details->>email", email.replace(/[\\%_]/g, (c) => `\\${c}`));
    const { data } = await q;
    bookingId = data?.[0]?.id ?? null;
  } catch {
    bookingId = null;
  }

  const { data: row, error } = await db
    .from("form_submissions")
    .insert({
      type: "intake",
      client_user_id: userId,
      client_name: name,
      data: {
        submittedAt,
        email,
        bookingId,
        answers,
        acknowledgments: {
          privacyNoticeReceived: true,
          privacyNoticeAcknowledgedAt: privacyAt,
          healthInfoUse: acks.healthUse === true ? true : acks.healthUse === false ? false : null,
          accuracy: true,
        },
      },
    })
    .select("id")
    .maybeSingle();

  if (error || !row) {
    return NextResponse.json({ error: "We couldn't send your answers just now. Please try again, or call +1 (832) 359-9658." }, { status: 502 });
  }

  // Notice to Bimz — no health details in email; they're in the admin.
  const adminLink = `${siteUrl()}/admin/${bookingId ? `consultations/${bookingId}` : "forms/intakes"}`;
  await sendEmail({
    to: BIMZ_INBOX,
    replyTo: email,
    kind: "intake_staff",
    ref: { intakeId: row.id, bookingId },
    subject: `Intake received — ${name}${typeof answers.appointmentWhen === "string" ? ` · ${answers.appointmentWhen}` : ""}`,
    html: emailShell(
      "Pre-consultation intake received",
      `<p><b>${esc(name)}</b> sent their pre-consultation intake${userId ? "" : " (guest)"}.</p>
       <p>Privacy notice acknowledged: ${esc(new Date(privacyAt).toLocaleString("en-US", { timeZone: "America/Chicago" }))} (US Central).</p>
       <p style="margin:18px 0 6px"><a href="${esc(adminLink)}" style="display:inline-block;background:#1B0E17;color:#fff;text-decoration:none;padding:12px 22px;border-radius:999px;font-family:Arial,sans-serif;font-size:14px;font-weight:bold">View the answers in Admin</a></p>
       <p style="font-size:13px;color:#8a8392">Answers are kept in the admin only (not in this email) because they may include health details.</p>`,
    ),
  }).catch(() => undefined);

  return NextResponse.json({ ok: true, id: row.id, bookingId });
}
