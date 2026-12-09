import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { emailShell } from "@/lib/email/template";

/* Custom-build quotes. A quote lives on the request (form_submissions,
   type "builder_request", data.quote). The client's approval link is
   /quote/<requestId>.<version>.<signature> — an HMAC, so nothing secret is
   stored, and sending a revised quote (new version) retires the old link. */

export type Quote = {
  version: number;
  price: number;
  includes: string | null;
  leadTime: string | null;
  note: string | null;
  validUntil: string; // ISO
  sentAt: string;
  sentBy: string | null;
  viewedAt?: string | null;
  respondedAt?: string | null;
  response?: "accepted" | "declined" | null;
  responseMessage?: string | null;
};

export type HistoryItem = { at: string; by: string; event: string; detail?: string | null };

export type Invoice = { draftOrderId: string; name: string; invoiceUrl: string | null; price: number; sentAt: string; journeyId: string | null };

const secret = () => process.env.TRACKING_SECRET || process.env.CRON_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const sign = (id: string, v: number) => createHmac("sha256", secret()).update(`quote:${id}:${v}`).digest("base64url").slice(0, 32);

export const quoteCode = (id: string, version: number) => `${id}.${version}.${sign(id, version)}`;
export const quoteUrl = (site: string, id: string, version: number) => `${site}/quote/${quoteCode(id, version)}`;

export function verifyQuoteCode(code: string): { id: string; version: number } | null {
  let decoded = "";
  try {
    decoded = decodeURIComponent(code || "");
  } catch {
    return null;
  }
  const [id, v, sig] = decoded.split(".");
  const version = Number(v);
  if (!id || !sig || !Number.isInteger(version) || version < 1 || !secret()) return null;
  const want = Buffer.from(sign(id, version));
  const got = Buffer.from(sig);
  return want.length === got.length && timingSafeEqual(want, got) ? { id, version } : null;
}

/** Add to the request's activity log (newest last, capped). */
export const withHistory = (d: Record<string, unknown>, item: Omit<HistoryItem, "at">): HistoryItem[] =>
  [...((d.history as HistoryItem[]) ?? []), { at: new Date().toISOString(), ...item }].slice(-80);

/** Client questions from the log, each marked answered if staff replied after it. */
export function questionsOf(history: HistoryItem[] | undefined): { at: string; text: string; answered: boolean; reply?: string | null }[] {
  const h = history ?? [];
  return h
    .map((x, i) => ({ x, i }))
    .filter(({ x }) => x.event === "Client asked a question")
    .map(({ x, i }) => {
      const reply = h.slice(i + 1).find((y) => y.event === "Replied to the client");
      return { at: x.at, text: (x.detail ?? "").replace(/^v\d+: /, ""), answered: Boolean(reply), reply: reply?.detail ?? null };
    });
}

export function replyEmail(c: { name: string; reference: string | null; question: string | null; answer: string; link: string | null }) {
  return {
    subject: `About your custom wig quote${c.reference ? ` (${c.reference})` : ""}`,
    html: emailShell(
      `Hi ${firstName(c.name)},`,
      `${c.question ? `<p style="margin:0 0 6px;color:#8a8392">You asked:</p><p style="margin:0 0 14px;padding:10px 14px;background:#F6F1EA;border-radius:10px;white-space:pre-line">“${esc(c.question)}”</p>` : ""}
       <p style="white-space:pre-line">${esc(c.answer)}</p>
       ${c.link ? button(c.link, "View & respond to your quote") : ""}${foot}`,
    ),
  };
}

export const money = (n: number) => `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const isExpired = (q: Pick<Quote, "validUntil">) => new Date(q.validUntil).getTime() < Date.now();
const longDate = (iso: string) => new Date(iso).toLocaleDateString("en-US", { timeZone: "America/Chicago", month: "long", day: "numeric", year: "numeric" });

const esc = (v: unknown) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const button = (href: string, label: string) =>
  `<p style="margin:20px 0 6px"><a href="${esc(href)}" style="display:inline-block;background:#1B0E17;color:#fff;text-decoration:none;padding:12px 22px;border-radius:999px;font-family:Arial,sans-serif;font-size:14px;font-weight:bold">${esc(label)}</a></p>`;
const foot = `<p style="font-size:13px;color:#9a93a3;margin-top:18px">Questions? Reply to this email or call +1 (832) 359-9658.</p>`;
const firstName = (n: string) => esc((n || "").trim().split(" ")[0] || "there");

export function quoteEmail(c: { name: string; reference: string | null; summary: string | null; quote: Quote; link: string; wigName?: string | null; revised: boolean }) {
  const q = c.quote;
  const rows: [string, string][] = [
    ["Your design", c.summary || "Custom wig"],
    ...(c.wigName ? [["Wig name", c.wigName] as [string, string]] : []),
    ["Price", money(q.price)],
    ...(q.leadTime ? [["Ready in", q.leadTime] as [string, string]] : []),
    ["Quote valid until", longDate(q.validUntil)],
  ];
  const table = `<table style="width:100%;border-collapse:collapse;font-size:14px;margin:12px 0">${rows
    .map(([k, v]) => `<tr><td style="padding:8px 10px 8px 0;border-bottom:1px solid #eee;color:#8a8392;width:40%">${esc(k)}</td><td style="padding:8px 0;border-bottom:1px solid #eee;font-weight:bold">${esc(v)}</td></tr>`)
    .join("")}</table>`;
  return {
    subject: `${c.revised ? "Your updated quote" : "Your custom wig quote"}${c.reference ? ` (${c.reference})` : ""}`,
    html: emailShell(
      `${c.revised ? "Your updated quote" : "Your quote is ready"}, ${firstName(c.name)}.`,
      `<p>Thank you for designing your piece with us. Here's your personal quote${c.revised ? " (this replaces the earlier one)" : ""}.</p>
       ${table}
       ${q.includes ? `<p style="margin:0 0 4px"><b>What's included</b></p><p style="margin:0 0 12px;white-space:pre-line">${esc(q.includes)}</p>` : ""}
       ${q.note ? `<p style="margin:0 0 12px;white-space:pre-line">${esc(q.note)}</p>` : ""}
       <p>Take a look and let us know — you can accept, decline or ask a question from the link below. Nothing is charged until you accept and pay the secure invoice.</p>
       ${button(c.link, "View & respond to your quote")}
       <p style="font-size:13px;color:#9a93a3">This link is private to you — please don't forward it.</p>${foot}`,
    ),
  };
}

export function acceptedEmail(c: { name: string; reference: string | null; price: number }) {
  return {
    subject: `Thank you — your custom wig is going ahead${c.reference ? ` (${c.reference})` : ""}`,
    html: emailShell(
      `Wonderful, ${firstName(c.name)}.`,
      `<p>Thank you for accepting your quote of <b>${esc(money(c.price))}</b>. We'll send you a secure invoice shortly — your piece goes into production as soon as it's paid. We'll keep you updated at every step.</p>${foot}`,
    ),
  };
}

export function invoiceEmail(c: { name: string; reference: string | null; price: number; invoiceUrl: string }) {
  return {
    subject: `Your secure invoice${c.reference ? ` (${c.reference})` : ""}`,
    html: emailShell(
      `Your invoice is ready, ${firstName(c.name)}.`,
      `<p>Here's the secure invoice for your custom wig — <b>${esc(money(c.price))}</b>. Once it's paid, your piece goes into production and we'll keep you updated until it's in your hands.</p>${button(c.invoiceUrl, "Pay securely")}${foot}`,
    ),
  };
}

export function closedEmail(c: { name: string; reference: string | null; message?: string | null; site: string }) {
  return {
    subject: `About your custom wig request${c.reference ? ` (${c.reference})` : ""}`,
    html: emailShell(
      `Thank you, ${firstName(c.name)}.`,
      `<p>Thank you for designing a custom piece with us. This request is now closed.</p>${c.message ? `<p style="white-space:pre-line">${esc(c.message)}</p>` : ""}<p>Whenever you'd like to try another design or talk it through, we're here.</p>${button(`${c.site}/builder`, "Design another")}${foot}`,
    ),
  };
}

export function staffResponseEmail(c: { what: "accepted" | "declined" | "question"; name: string; email: string; reference: string | null; message?: string | null; adminLink: string; price?: number }) {
  const head = c.what === "accepted" ? `${c.name} accepted their quote` : c.what === "declined" ? `${c.name} declined their quote` : `${c.name} has a question about their quote`;
  return {
    subject: `${head}${c.reference ? ` — ${c.reference}` : ""}`,
    html: emailShell(
      esc(head),
      `<p>${c.what === "accepted" ? `Accepted at <b>${esc(money(c.price ?? 0))}</b>. Next step: send the invoice from the request page.` : c.what === "declined" ? "The request is now closed." : "Reply to this email to answer them directly."}</p>
       ${c.message ? `<p style="margin:12px 0;padding:12px 14px;background:#F6F1EA;border-radius:10px;white-space:pre-line">“${esc(c.message)}”</p>` : ""}
       <p>Client: ${esc(c.email)}</p>${button(c.adminLink, "Open the request")}`,
    ),
  };
}
