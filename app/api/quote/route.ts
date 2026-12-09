import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendEmail } from "@/lib/email/resend";
import { siteUrl } from "@/lib/journey/notify";
import { stripTags } from "@/lib/text";
import { acceptedEmail, isExpired, staffResponseEmail, verifyQuoteCode, withHistory, type Quote } from "@/lib/buildQuote";

export const runtime = "nodejs";

/* The client's response to a custom-build quote, from the private link in
   their quote email: accept, decline (with an optional reason) or ask a
   question. Only the latest quote version can be answered, once. */

const BIMZ_INBOX = process.env.BIMZ_REQUESTS_EMAIL || "hello@bimzhair.com";
const MAX_QUESTIONS = 5;

export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { code?: string; action?: string; message?: string };
  const ref = verifyQuoteCode(b.code ?? "");
  if (!ref) return NextResponse.json({ error: "This link isn't valid." }, { status: 404 });
  if (!["accept", "decline", "question"].includes(b.action ?? "")) return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  const message = typeof b.message === "string" ? b.message.trim().slice(0, 1000) || null : null;
  if (b.action === "question" && !message) return NextResponse.json({ error: "Please write your question." }, { status: 400 });

  const db = createAdminClient();
  const { data: row } = await db.from("form_submissions").select("id, type, client_name, data").eq("id", ref.id).maybeSingle();
  if (!row || row.type !== "builder_request") return NextResponse.json({ error: "This link isn't valid." }, { status: 404 });
  const d = (row.data ?? {}) as Record<string, unknown>;
  const q = d.quote as Quote | undefined;
  if (!q || q.version !== ref.version) return NextResponse.json({ error: "This quote has been replaced by a newer one — please use the link in your latest email." }, { status: 410 });
  if (q.response) return NextResponse.json({ error: `You've already ${q.response} this quote.` }, { status: 409 });
  if (d.status !== "quote_sent") return NextResponse.json({ error: "This quote can't be answered any more. Please contact us." }, { status: 409 });

  const contact = (d.contact ?? {}) as { name?: string; email?: string };
  const name = stripTags(contact.name || row.client_name || "Client");
  const email = contact.email ?? "";
  const reference = (d.reference as string) ?? null;
  const now = new Date().toISOString();
  const adminLink = `${siteUrl()}/admin/builds/${row.id}`;
  const by = "Client";

  if (b.action === "question") {
    const asked = ((d.history as { event: string; detail?: string }[]) ?? []).filter((h) => h.event === "Client asked a question" && h.detail?.startsWith(`v${q.version}:`)).length;
    if (asked >= MAX_QUESTIONS) return NextResponse.json({ error: "We've got your questions — we'll reply by email shortly." }, { status: 429 });
    const { error } = await db.from("form_submissions").update({ data: { ...d, history: withHistory(d, { by, event: "Client asked a question", detail: `v${q.version}: ${message}` }) } }).eq("id", row.id);
    if (error) return NextResponse.json({ error: "Couldn't send your question. Please try again." }, { status: 500 });
    await sendEmail({ to: BIMZ_INBOX, replyTo: email || undefined, kind: "build_quote_question", ref: { requestId: row.id }, ...staffResponseEmail({ what: "question", name, email, reference, message, adminLink }) });
    return NextResponse.json({ ok: true });
  }

  if (b.action === "accept" && isExpired(q)) return NextResponse.json({ error: "This quote has expired. Ask us a question below and we'll send a fresh one." }, { status: 410 });

  const accepted = b.action === "accept";
  const next = {
    ...d,
    status: accepted ? "accepted" : "declined",
    statusUpdatedAt: now,
    statusUpdatedBy: "client",
    quote: { ...q, response: accepted ? "accepted" : "declined", respondedAt: now, responseMessage: message },
    history: withHistory(d, { by, event: accepted ? "Client accepted the quote" : "Client declined the quote", detail: message }),
  };
  // Only answer if nobody else has changed it meanwhile (double clicks, staff edits).
  const { data: done, error } = await db.from("form_submissions").update({ data: next }).eq("id", row.id).eq("data->>status", "quote_sent").select("id");
  if (error) return NextResponse.json({ error: "Couldn't save your answer. Please try again." }, { status: 500 });
  if (!done?.length) return NextResponse.json({ error: "This quote has just changed — please refresh the page." }, { status: 409 });

  await sendEmail({ to: BIMZ_INBOX, replyTo: email || undefined, kind: `build_quote_${accepted ? "accepted" : "declined"}`, ref: { requestId: row.id }, ...staffResponseEmail({ what: accepted ? "accepted" : "declined", name, email, reference, message, adminLink, price: q.price }) });
  if (accepted && email) await sendEmail({ to: email, kind: "build_accepted", ref: { requestId: row.id }, ...acceptedEmail({ name, reference, price: q.price }) });
  return NextResponse.json({ ok: true, status: next.status });
}
