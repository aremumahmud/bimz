import { NextResponse } from "next/server";
import { getStaffUser } from "@/lib/authz";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendEmail } from "@/lib/email/resend";
import { siteUrl } from "@/lib/journey/notify";
import { buildStatusEmail } from "@/lib/pipelineEmails";
import { createCustomDraftOrder } from "@/lib/shopify/draftOrders";
import { clientForms } from "@/lib/admin/consultationData";
import { stripTags } from "@/lib/text";
import { setBuildStep, shopifyInvoicePaid } from "@/lib/buildProduction";
import {
  acceptedEmail, closedEmail, invoiceEmail, money, questionsOf, quoteEmail, quoteUrl, replyEmail, withHistory,
  type Invoice, type Quote,
} from "@/lib/buildQuote";

export const runtime = "nodejs";

/* Staff actions on one custom-build request, in flow order:
   start_review → send_quote (email with approval link) → [client responds on
   /quote/…, or staff mark_accepted after a call] → create_invoice (Shopify
   draft order + order journey + email) → done. Also close / reopen, and
   internal notes. Every step is written to the request's activity log. */

type Body = {
  id?: string;
  action?: string;
  notify?: boolean;
  price?: number | string;
  includes?: string;
  leadTime?: string;
  note?: string;
  validDays?: number | string;
  nameStatus?: string;
  approvedName?: string;
  message?: string;
};

const txt = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) || null : null);

export async function POST(req: Request) {
  const staff = await getStaffUser();
  if (!staff) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as Body;
  if (!b.id || !b.action) return NextResponse.json({ error: "Invalid request." }, { status: 400 });

  const db = createAdminClient();
  const { data: row } = await db.from("form_submissions").select("id, type, client_name, client_user_id, data").eq("id", b.id).maybeSingle();
  if (!row || row.type !== "builder_request") return NextResponse.json({ error: "Request not found." }, { status: 404 });

  const d = (row.data ?? {}) as Record<string, unknown>;
  const status = (d.status as string) || "new";
  const contact = (d.contact ?? {}) as { name?: string; email?: string };
  const name = stripTags(contact.name || row.client_name || "");
  const email = contact.email ?? null;
  const reference = (d.reference as string) ?? null;
  const quote = (d.quote as Quote | undefined) ?? null;
  const by = staff.email ?? "Staff";
  const site = siteUrl();
  const now = new Date().toISOString();

  const save = async (next: Record<string, unknown>) => {
    const { error } = await db.from("form_submissions").update({ data: { ...d, ...next, statusUpdatedAt: now, statusUpdatedBy: by } }).eq("id", row.id);
    return !error;
  };
  const mail = async (kind: string, msg: { subject: string; html: string }) => {
    if (!email) return false;
    const r = await sendEmail({ to: email, kind, ref: { requestId: row.id }, subject: msg.subject, html: msg.html });
    return r.ok && !r.skipped;
  };

  switch (b.action) {
    case "start_review": {
      if (status !== "new") return NextResponse.json({ error: "This request is already past review." }, { status: 409 });
      const ok = await save({ status: "reviewing", history: withHistory(d, { by, event: "Moved to review" }) });
      if (!ok) return NextResponse.json({ error: "Couldn't save." }, { status: 500 });
      let emailed = false;
      if (b.notify) {
        const msg = buildStatusEmail("reviewing", { name, email: email ?? "", reference, summary: (d.summary as string) ?? null, site });
        if (msg) emailed = await mail("build_status", msg);
      }
      return NextResponse.json({ ok: true, emailed });
    }

    case "send_quote": {
      if (["accepted", "invoiced"].includes(status)) return NextResponse.json({ error: "The client has already accepted a quote." }, { status: 409 });
      const price = Math.round(Number(b.price) * 100) / 100;
      if (!Number.isFinite(price) || price <= 0) return NextResponse.json({ error: "Enter a price above $0." }, { status: 400 });
      if (!email) return NextResponse.json({ error: "There's no email address on this request, so the quote can't be sent." }, { status: 400 });
      const days = Math.min(90, Math.max(1, Math.round(Number(b.validDays) || 14)));
      const version = (quote?.version ?? 0) + 1;
      const q: Quote = {
        version,
        price,
        includes: txt(b.includes, 1500),
        leadTime: txt(b.leadTime, 80),
        note: txt(b.note, 1500),
        validUntil: new Date(Date.now() + days * 86400000).toISOString(),
        sentAt: now,
        sentBy: by,
        viewedAt: null,
        respondedAt: null,
        response: null,
        responseMessage: null,
      };
      // The name decision travels with the quote.
      const nameNext: Record<string, unknown> = {};
      if (d.proposedName && b.nameStatus && ["approved", "changed", "pending_approval"].includes(b.nameStatus)) {
        nameNext.proposedNameStatus = b.nameStatus;
        nameNext.approvedName = b.nameStatus === "changed" ? txt(b.approvedName, 60) : null;
      }
      const wigName =
        (nameNext.proposedNameStatus ?? d.proposedNameStatus) === "approved" ? (d.proposedName as string)
        : (nameNext.proposedNameStatus ?? d.proposedNameStatus) === "changed" ? ((nameNext.approvedName ?? d.approvedName) as string | null)
        : null;
      const revised = Boolean(quote);
      const ok = await save({
        ...nameNext,
        status: "quote_sent",
        quote: q,
        quotes: [...((d.quotes as Quote[]) ?? []), ...(quote ? [quote] : [])].slice(-10),
        history: withHistory(d, { by, event: revised ? `Sent revised quote (v${version})` : "Sent quote", detail: `${money(price)}${q.leadTime ? ` · ${q.leadTime}` : ""} · valid ${days} days` }),
      });
      if (!ok) return NextResponse.json({ error: "Couldn't save the quote." }, { status: 500 });
      const link = quoteUrl(site, row.id, version);
      const emailed = await mail("build_quote", quoteEmail({ name, reference, summary: (d.summary as string) ?? null, quote: q, link, wigName, revised }));
      return NextResponse.json({ ok: true, emailed, link });
    }

    case "mark_accepted": {
      if (status !== "quote_sent" || !quote) return NextResponse.json({ error: "Send a quote first." }, { status: 409 });
      const ok = await save({
        status: "accepted",
        quote: { ...quote, response: "accepted", respondedAt: now, responseMessage: txt(b.message, 500) },
        history: withHistory(d, { by, event: "Marked accepted for the client", detail: txt(b.message, 500) }),
      });
      if (!ok) return NextResponse.json({ error: "Couldn't save." }, { status: 500 });
      const emailed = b.notify ? await mail("build_accepted", acceptedEmail({ name, reference, price: quote.price })) : false;
      return NextResponse.json({ ok: true, emailed });
    }

    case "create_invoice": {
      if (status !== "accepted" || !quote) return NextResponse.json({ error: "The quote must be accepted before invoicing." }, { status: 409 });
      if (d.invoice) return NextResponse.json({ error: "An invoice already exists for this request." }, { status: 409 });
      if (!email) return NextResponse.json({ error: "There's no email address to invoice." }, { status: 400 });
      // Medical pieces: intake and consents must be in place first (same rule as consultations).
      if (d.category === "medical") {
        const { intake, consents } = await clientForms({ bookingId: "", userId: row.client_user_id ?? null, email });
        const has = (t: string) => consents.some((c) => c.type === t);
        const missing = [!intake && "intake", !has("consult_fitting") && "consultation consent", !has("cranial_prosthesis") && "cranial prosthesis consent"].filter(Boolean);
        if (missing.length) return NextResponse.json({ error: `Medical piece: the client still needs to complete ${missing.join(", ")} before invoicing.` }, { status: 409 });
      }
      // Claim the invoice step first so a double click can't create two.
      const { data: claimed } = await db.from("form_submissions").update({ data: { ...d, invoicing: now } }).eq("id", row.id).is("data->>invoicing", null).select("id");
      if (!claimed?.length) return NextResponse.json({ error: "An invoice is already being created." }, { status: 409 });
      try {
        const draft = await createCustomDraftOrder({
          email,
          lines: [{ title: `Custom wig${reference ? ` ${reference}` : ""} — ${(d.summary as string) || "custom design"}`.slice(0, 250), price: quote.price }],
          note: `Bimz custom build request ${reference ?? row.id}. Quote v${quote.version} accepted.`,
        });
        const { data: journey } = await db
          .from("order_journeys")
          .insert({ user_id: row.client_user_id ?? null, final_price: quote.price, price_source: "custom_quote", stage: "payment", fulfilment_status: "confirmed", shopify_draft_order_id: draft.id.split("/").pop() })
          .select("id")
          .maybeSingle();
        const invoice: Invoice = { draftOrderId: draft.id, name: draft.name, invoiceUrl: draft.invoiceUrl, price: quote.price, sentAt: now, journeyId: journey?.id ?? null };
        const emailed = draft.invoiceUrl ? await mail("build_invoice", invoiceEmail({ name, reference, price: quote.price, invoiceUrl: draft.invoiceUrl })) : false;
        await save({ status: "invoiced", invoice, invoicing: null, history: withHistory(d, { by, event: "Invoice created", detail: `${draft.name} · ${money(quote.price)}${emailed ? " · emailed to the client" : ""}` }) });
        return NextResponse.json({ ok: true, emailed, invoiceUrl: draft.invoiceUrl, journeyId: journey?.id ?? null });
      } catch (e) {
        await db.from("form_submissions").update({ data: { ...d, invoicing: null } }).eq("id", row.id);
        return NextResponse.json({ error: `Shopify couldn't create the invoice: ${e instanceof Error ? e.message : "unknown error"}` }, { status: 502 });
      }
    }

    case "mark_paid":
    case "start_production":
    case "mark_made": {
      const step = b.action === "mark_paid" ? "paid" : b.action === "start_production" ? "in_production" : "produced";
      const r = await setBuildStep(db, { id: row.id, client_name: row.client_name, data: d }, step, { by, notify: Boolean(b.notify), userId: row.client_user_id ?? null });
      return r.ok ? NextResponse.json({ ok: true, emailed: r.emailed }) : NextResponse.json({ error: r.error }, { status: r.code });
    }

    case "check_payment": {
      const invoice = (d.invoice as Invoice | undefined) ?? null;
      if (!invoice) return NextResponse.json({ error: "There's no invoice yet." }, { status: 409 });
      if (status !== "invoiced") return NextResponse.json({ ok: true, paid: true, already: true });
      try {
        const r = await shopifyInvoicePaid(invoice.draftOrderId);
        if (!r.paid) return NextResponse.json({ ok: true, paid: false });
        const s = await setBuildStep(db, { id: row.id, client_name: row.client_name, data: d }, "paid", { by, notify: true, orderId: r.orderId, orderName: r.orderName, userId: row.client_user_id ?? null });
        return s.ok ? NextResponse.json({ ok: true, paid: true, emailed: s.emailed, orderName: r.orderName }) : NextResponse.json({ error: s.error }, { status: s.code });
      } catch (e) {
        return NextResponse.json({ error: `Couldn't reach Shopify: ${e instanceof Error ? e.message : "unknown error"}` }, { status: 502 });
      }
    }

    case "close": {
      if (["invoiced", "paid", "in_production", "produced", "declined"].includes(status)) return NextResponse.json({ error: "This request can't be closed now." }, { status: 409 });
      const message = txt(b.message, 800);
      const ok = await save({ status: "declined", closedReason: message, history: withHistory(d, { by, event: "Closed the request", detail: message }) });
      if (!ok) return NextResponse.json({ error: "Couldn't save." }, { status: 500 });
      const emailed = b.notify ? await mail("build_closed", closedEmail({ name, reference, message, site })) : false;
      return NextResponse.json({ ok: true, emailed });
    }

    case "reopen": {
      if (status !== "declined") return NextResponse.json({ error: "Only closed requests can be reopened." }, { status: 409 });
      const ok = await save({ status: "reviewing", history: withHistory(d, { by, event: "Reopened the request" }) });
      return ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Couldn't save." }, { status: 500 });
    }

    case "client_note": {
      const note = txt(b.message, 500);
      const ok = await save({ clientNote: note, history: withHistory(d, { by, event: note ? "Updated the note shown in My Bimz" : "Removed the My Bimz note", detail: note }) });
      return ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Couldn't save." }, { status: 500 });
    }

    case "reply": {
      const answer = txt(b.message, 2000);
      if (!answer) return NextResponse.json({ error: "Write your reply first." }, { status: 400 });
      if (!email) return NextResponse.json({ error: "There's no email address on this request." }, { status: 400 });
      const open = questionsOf(d.history as never).filter((x) => !x.answered);
      const question = open.length ? open[open.length - 1].text : null;
      const link = quote && status === "quote_sent" && !quote.response ? quoteUrl(site, row.id, quote.version) : null;
      const emailed = await mail("build_quote_reply", replyEmail({ name, reference, question, answer, link }));
      if (!emailed) return NextResponse.json({ error: "The email couldn't be sent, so nothing was recorded. Check the email settings, or reply from your inbox." }, { status: 502 });
      const ok = await save({ history: withHistory(d, { by, event: "Replied to the client", detail: answer }) });
      return ok ? NextResponse.json({ ok: true, emailed }) : NextResponse.json({ error: "Reply sent, but couldn't be logged." }, { status: 500 });
    }

    case "internal_note": {
      const note = txt(b.message, 1000);
      if (!note) return NextResponse.json({ error: "Write a note first." }, { status: 400 });
      const ok = await save({ history: withHistory(d, { by, event: "Note", detail: note }) });
      return ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Couldn't save." }, { status: 500 });
    }

    case "name": {
      if (!d.proposedName || !b.nameStatus || !["approved", "changed", "pending_approval"].includes(b.nameStatus)) return NextResponse.json({ error: "Invalid name decision." }, { status: 400 });
      const approvedName = b.nameStatus === "changed" ? txt(b.approvedName, 60) : null;
      if (b.nameStatus === "changed" && !approvedName) return NextResponse.json({ error: "Enter the name you'd suggest." }, { status: 400 });
      const ok = await save({
        proposedNameStatus: b.nameStatus,
        approvedName,
        history: withHistory(d, { by, event: b.nameStatus === "approved" ? `Approved the name “${d.proposedName}”` : b.nameStatus === "changed" ? `Suggested the name “${approvedName}”` : "Name back to pending" }),
      });
      return ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Couldn't save." }, { status: 500 });
    }

    default:
      return NextResponse.json({ error: "Unknown action." }, { status: 400 });
  }
}

