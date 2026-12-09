import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { signUploadPath, UPLOAD_BUCKET } from "@/lib/supabase/storage";
import { sendEmail } from "@/lib/email/resend";
import { emailShell } from "@/lib/email/template";
import { makeShareCode, previewKey, reviewRows, sanitizeSelections, summaryLine } from "@/lib/wigBuilder";
import { lookupPreview } from "@/lib/wigPreviews";

export const runtime = "nodejs";

/* Custom wig builder — QUOTE REQUEST ONLY.
   The customer submits their exact design (+ optional inspiration photo and a
   proposed wig name) and contact details. Bimz receives the full design by
   email and as a staff-only record; the customer gets a confirmation. No price,
   cart, checkout, booking or invoice is created here. Bimz replies with a quote;
   only after the customer agrees does staff send a Shopify draft-order invoice.
   The proposed name is pending until Bimpe approves it for this customer's wig.

   Accepts JSON, or multipart form-data with a JSON "payload" field + optional
   "photo" file (image, ≤10 MB) stored in the PRIVATE bimz-uploads bucket.
   Storage: public.form_submissions (type "builder_request") — no migration.
   Bimz inbox: BIMZ_REQUESTS_EMAIL (falls back to hello@bimzhair.com). */

const BIMZ_INBOX = process.env.BIMZ_REQUESTS_EMAIL || "hello@bimzhair.com";
const CONTACT_PREFS = ["Email", "Phone call", "Text message", "WhatsApp"] as const;
const PHOTO_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic", "image/heif": "heif" };
const MAX_PHOTO = 10 * 1024 * 1024;

const esc = (v: unknown) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const clean = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/<[^>]*>?/g, "").replace(/\s+/g, " ").trim().slice(0, max) : "");
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export async function POST(req: Request) {
  let body: Record<string, unknown>;
  let photo: File | null = null;
  try {
    if ((req.headers.get("content-type") || "").includes("multipart/form-data")) {
      const form = await req.formData();
      body = JSON.parse(String(form.get("payload") || "{}"));
      const f = form.get("photo");
      if (f instanceof File && f.size > 0) photo = f;
    } else {
      body = await req.json();
    }
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  // Honeypot: real people never fill the hidden "company" field. Pretend success.
  // (Not called "company": browsers autofill that, which silently dropped real requests.)
  if (clean(body.hp, 200)) {
    console.warn("[builds/request] spam trap filled — request dropped");
    return NextResponse.json({ ok: true, reference: makeShareCode() });
  }

  const name = clean(body.name, 120);
  const email = clean(body.email, 200).toLowerCase();
  const phone = clean(body.phone, 40);
  const contactPref = (CONTACT_PREFS as readonly string[]).includes(String(body.contactPref)) ? String(body.contactPref) : "Email";

  const fieldErrors: Record<string, string> = {};
  if (name.length < 2) fieldErrors.name = "Please enter your name.";
  if (!EMAIL_RE.test(email)) fieldErrors.email = "Please enter a valid email address.";
  if (contactPref !== "Email" && phone.replace(/\D/g, "").length < 7) fieldErrors.phone = "Please add a phone number so we can reach you that way.";
  if (body.consent !== true) fieldErrors.consent = "Please confirm we may contact you about this request.";
  if (photo && !PHOTO_TYPES[photo.type]) fieldErrors.photo = "Please upload a JPG, PNG, WebP or HEIC image.";
  if (photo && photo.size > MAX_PHOTO) fieldErrors.photo = "That photo is too large — please keep it under 10 MB.";
  if (Object.keys(fieldErrors).length) return NextResponse.json({ error: "Please check the highlighted fields.", fieldErrors }, { status: 422 });

  const selections = sanitizeSelections(body.selections);
  const rows = reviewRows(selections);
  const summary = summaryLine(selections);
  const key = previewKey(selections);
  const preview = key ? lookupPreview(key) : { status: "unavailable" as const };
  const previewRef = preview.status === "match" ? preview.row.id : null;
  if (!selections.category) {
    return NextResponse.json({ error: "Please choose medical or fashion at the first step, then send your request." }, { status: 422 });
  }
  // The builder only offers combinations we have previews for; anything else
  // is an old or tampered submission, so ask them to pick again.
  if (!previewRef) {
    return NextResponse.json({ error: "That combination isn't available right now — please adjust your choices in the builder and try again." }, { status: 422 });
  }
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

  // Optional inspiration photo → private bucket (path stored; signed link for staff).
  let photoPath: string | null = null;
  let photoUrl: string | null = null;
  if (photo) {
    try {
      const db = createAdminClient();
      photoPath = `builder-requests/${reference}.${PHOTO_TYPES[photo.type]}`;
      const { error } = await db.storage.from(UPLOAD_BUCKET).upload(photoPath, Buffer.from(await photo.arrayBuffer()), { contentType: photo.type, upsert: false });
      if (error) photoPath = null;
      else photoUrl = await signUploadPath(photoPath, 60 * 60 * 24 * 7);
    } catch {
      photoPath = null;
    }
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
        summary,
        category: selections.category,
        previewId: previewRef, // illustrative reference shown to the customer, if any
        proposedName: selections.proposedName || null,
        proposedNameStatus: selections.proposedName ? "pending_approval" : null,
        inspirationPhotoPath: photoPath,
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
      `<p><b>${esc(name)}</b> designed a piece in the custom wig builder and is asking for an estimate.</p>
       <p style="margin:0 0 4px"><b>Contact</b></p>
       <p style="margin:0 0 16px">${esc(email)}${phone ? `<br/>${esc(phone)}` : ""}<br/>Prefers: ${esc(contactPref)}</p>
       <p style="margin:0 0 6px"><b>Design</b> — ${esc(summary)}</p>
       ${designTable}
       <p style="margin:14px 0 0">Preview shown to the customer: ${previewRef ? `<b>${esc(previewRef)}</b> (illustrative style reference — not a production spec)` : "<i>none — preview unavailable for this combination</i>"}</p>
       ${photoUrl ? `<p style="margin:8px 0 0">Inspiration photo: <a href="${esc(photoUrl)}">view (private link, valid 7 days)</a></p>` : ""}
       ${selections.proposedName ? `<p style="margin:8px 0 0">Proposed wig name: <b>${esc(selections.proposedName)}</b> — pending your approval for this customer's wig only.</p>` : ""}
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
       ${selections.proposedName ? `<p style="margin-top:12px">You suggested calling your wig <b>${esc(selections.proposedName)}</b>. Bimpe will confirm the name with your quote.</p>` : ""}
       <p style="margin-top:16px">Nothing has been charged. If you're happy with the quote, we'll send a secure invoice to confirm your order.</p>
       <p style="font-size:13px;color:#9a93a3">Questions? Reply to this email or call +1 (832) 359-9658.</p>`,
    ),
  });

  return NextResponse.json({ ok: true, reference, previewId: previewRef, photo: Boolean(photoPath) });
}
