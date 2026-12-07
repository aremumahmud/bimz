import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { sendEmail } from "@/lib/email/resend";
import { emailShell } from "@/lib/email/template";
import { makeShareCode, reviewRows, sanitizeSelections, summaryLine } from "@/lib/wigBuilder";

export const runtime = "nodejs";

/* Custom wig builder — QUOTE REQUEST ONLY.
   The customer submits their design + contact details; Bimz receives the full
   design by email and as a staff-only record; the customer gets a confirmation.
   No price, cart, checkout, booking or invoice is created here. Bimz replies with
   a quote, and only after the customer agrees does staff send a Shopify
   draft-order invoice (separately, from the admin).

   Storage: public.form_submissions (type "builder_request") — staff-read RLS,
   service-role writes — so no new migration is needed.
   Bimz inbox: BIMZ_REQUESTS_EMAIL (falls back to hello@bimzhair.com). */

const BIMZ_INBOX = process.env.BIMZ_REQUESTS_EMAIL || "hello@bimzhair.com";
const CONTACT_PREFS = ["Email", "Phone call", "Text message", "WhatsApp"] as const;

const esc = (v: unknown) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const clean = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  // Honeypot: real people never fill the hidden "company" field. Pretend success.
  if (clean(body.company, 200)) return NextResponse.json({ ok: true, reference: makeShareCode() });

  const name = clean(body.name, 120);
  const email = clean(body.email, 200).toLowerCase();
  const phone = clean(body.phone, 40);
  const contactPref = (CONTACT_PREFS as readonly string[]).includes(String(body.contactPref)) ? String(body.contactPref) : "Email";
  const notes = typeof body.notes === "string" ? body.notes.trim().slice(0, 2000) : "";

  const fieldErrors: Record<string, string> = {};
  if (name.length < 2) fieldErrors.name = "Please enter your name.";
  if (!EMAIL_RE.test(email)) fieldErrors.email = "Please enter a valid email address.";
  if (contactPref !== "Email" && phone.replace(/\D/g, "").length < 7) fieldErrors.phone = "Please add a phone number so we can reach you that way.";
  if (body.consent !== true) fieldErrors.consent = "Please confirm we may contact you about this request.";
  if (Object.keys(fieldErrors).length) return NextResponse.json({ error: "Please check the highlighted fields.", fieldErrors }, { status: 422 });

  const selections = sanitizeSelections(body.selections);
  const rows = reviewRows(selections);
  const summary = summaryLine(selections);
  const reference = makeShareCode();
  const submittedAt = new Date().toISOString();

  // Link to the account when the customer is signed in (optional).
  let userId: string | null = null;
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getUser();
    userId = data.user?.id ?? null;
  } catch {
    userId = null;
  }

  // 1) Staff-only record.
  let stored = false;
  try {
    const db = createAdminClient();
    const { error } = await db.from("form_submissions").insert({
      type: "builder_request",
      client_user_id: userId,
      client_name: name,
      data: {
        reference,
        status: "new",
        submittedAt,
        contact: { name, email, phone: phone || null, contactPref },
        notes: notes || null,
        summary,
        journeyType: selections.journeyType,
        design: rows.map(({ label, value, chosen }) => ({ label, value, chosen })),
        selections,
      },
    });
    stored = !error;
  } catch {
    stored = false;
  }

  // 2) Email Bimz the full design + contact details (reply goes to the customer).
  const designTable = `<table style="width:100%;border-collapse:collapse;font-size:14px">${rows
    .map(
      (r) =>
        `<tr><td style="padding:7px 10px 7px 0;border-bottom:1px solid #eee;color:#8a8392;width:38%">${esc(r.label)}</td><td style="padding:7px 0;border-bottom:1px solid #eee;${r.chosen ? "font-weight:bold" : "color:#8a8392;font-style:italic"}">${esc(r.value)}</td></tr>`,
    )
    .join("")}</table>`;

  const toBimz = await sendEmail({
    to: BIMZ_INBOX,
    replyTo: email,
    kind: "builder_request",
    ref: { reference },
    subject: `New custom wig request ${reference} — ${name}`,
    html: emailShell(
      `Custom wig request ${esc(reference)}`,
      `<p><b>${esc(name)}</b> designed a piece in the wig builder and is asking for an estimate.</p>
       <p style="margin:0 0 4px"><b>Contact</b></p>
       <p style="margin:0 0 16px">${esc(email)}${phone ? `<br/>${esc(phone)}` : ""}<br/>Prefers: ${esc(contactPref)}</p>
       <p style="margin:0 0 6px"><b>Design</b> — ${esc(summary)}</p>
       ${designTable}
       ${notes ? `<p style="margin:16px 0 4px"><b>Notes from the customer</b></p><p style="margin:0;white-space:pre-wrap">${esc(notes)}</p>` : ""}
       <p style="margin-top:20px;font-size:13px;color:#8a8392">Quote request only — nothing has been charged or invoiced. Reply with a quote; send a Shopify draft-order invoice only after the customer agrees.${stored ? "" : " (Heads-up: this request could not be saved to the admin records — this email is the only copy.)"}</p>`,
    ),
  });

  // If Bimz has neither the record nor the email, the request would be lost — say so.
  if (!stored && !toBimz.ok) {
    return NextResponse.json(
      { error: "We couldn't send your request just now. Please try again, or email hello@bimzhair.com / call +1 (832) 359-9658." },
      { status: 502 },
    );
  }

  // 3) Confirmation to the customer (best-effort).
  const first = esc(name.split(" ")[0] || "there");
  await sendEmail({
    to: email,
    kind: "builder_request_confirmation",
    ref: { reference },
    subject: `We've received your custom wig request (${reference})`,
    html: emailShell(
      `Thank you, ${first}.`,
      `<p>Your custom wig design is with the Bimz Hair team. We'll review it and get back to you with a quote${contactPref !== "Email" ? ` by ${esc(contactPref.toLowerCase())}` : ""} — usually within 1–2 business days.</p>
       <p>Your reference: <b>${esc(reference)}</b></p>
       ${designTable}
       <p style="margin-top:16px">Nothing has been charged. If you're happy with the quote, we'll send a secure invoice to confirm your order.</p>
       <p style="font-size:13px;color:#9a93a3">Questions? Reply to this email or call +1 (832) 359-9658.</p>`,
    ),
  });

  return NextResponse.json({ ok: true, reference });
}
