import "server-only";
import { sendEmail, type SendResult } from "@/lib/email/resend";
import { emailShell } from "@/lib/email/template";

/* Client emails sent when staff move a pipeline card (only when they choose
   "Move & email"). Calm, short, and never include health details. */

const esc = (v: unknown) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const button = (href: string, label: string) =>
  `<p style="margin:20px 0 6px"><a href="${esc(href)}" style="display:inline-block;background:#1B0E17;color:#fff;text-decoration:none;padding:12px 22px;border-radius:999px;font-family:Arial,sans-serif;font-size:14px;font-weight:bold">${esc(label)}</a></p>`;
const foot = `<p style="font-size:13px;color:#9a93a3;margin-top:18px">Questions? Reply to this email or call +1 (832) 359-9658.</p>`;

type BookingCtx = { name: string; email: string; when?: string | null; type?: string | null; aftercare: boolean; manageLink?: string | null; site: string };

export function bookingStatusEmail(status: string, c: BookingCtx): { subject: string; html: string } | null {
  const first = esc((c.name || "").trim().split(" ")[0] || "there");
  const what = c.aftercare ? "aftercare visit" : "consultation";
  const where = /virtual|online|video/i.test(c.type || "") ? "By video (we'll send the link)" : "Our Frisco, Texas studio (we'll send the exact address before your visit)";
  const details = `<p style="margin:10px 0 0"><b>When:</b> ${esc(c.when || "To be confirmed")}<br/><b>Where:</b> ${esc(where)}</p>`;
  switch (status) {
    case "confirmed":
      return {
        subject: `Your Bimz ${what} is confirmed`,
        html: emailShell(
          `You're all set, ${first}.`,
          `<p>Your ${what} is confirmed. We're looking forward to seeing you.</p>${details}
           ${c.aftercare ? "<p>Bring your piece with you (or have it ready on camera) so we can look after it properly.</p>" : "<p>It's free, private and unhurried, with no obligation to decide that day.</p>"}
           ${c.manageLink ? button(c.manageLink, "Change your time") + `<p style="font-size:13px;color:#9a93a3">This link is private to you — please don't forward it.</p>` : ""}${foot}`,
        ),
      };
    case "completed":
      return {
        subject: c.aftercare ? "Your piece is all set" : "Thank you for coming to Bimz",
        html: emailShell(
          `Thank you, ${first}.`,
          c.aftercare
            ? `<p>It was lovely to see you and your piece. If anything doesn't feel quite right as you wear it, fit adjustments are always free — just let us know.</p>${button(`${c.site}/profile?tab=aftercare`, "My Bimz")}${foot}`
            : `<p>Thank you for your consultation. If you'd like to go ahead, we'll confirm the details and send a secure invoice — nothing is charged until you agree. You can find your forms and next steps in My Bimz.</p>${button(`${c.site}/profile`, "Open My Bimz")}${foot}`,
        ),
      };
    case "no_show":
      return {
        subject: `We missed you — book another time?`,
        html: emailShell(
          `We missed you, ${first}.`,
          `<p>We were sorry not to see you for your ${what}${c.when ? ` on ${esc(c.when)}` : ""}. Life happens — whenever you're ready, pick a new time that suits you.</p>${button(`${c.site}/booking${c.aftercare ? "?purpose=aftercare" : ""}`, "Book a new time")}${foot}`,
        ),
      };
    case "cancelled":
      return {
        subject: `Your Bimz ${what} has been cancelled`,
        html: emailShell(
          `Your ${what} has been cancelled.`,
          `<p>Hi ${first}, your ${what}${c.when ? ` on ${esc(c.when)}` : ""} has been cancelled. If this wasn't expected or you'd like a new time, we'd love to see you.</p>${button(`${c.site}/booking${c.aftercare ? "?purpose=aftercare" : ""}`, "Book a new time")}${foot}`,
        ),
      };
    default:
      return null;
  }
}

type BuildCtx = { name: string; email: string; reference?: string | null; summary?: string | null; site: string };

export function buildStatusEmail(status: string, c: BuildCtx): { subject: string; html: string } | null {
  const first = esc((c.name || "").trim().split(" ")[0] || "there");
  const ref = c.reference ? ` (${esc(c.reference)})` : "";
  const track = button(`${c.site}/profile?tab=builds`, "Follow it in My Bimz");
  switch (status) {
    case "reviewing":
      return {
        subject: `Bimpe is reviewing your custom wig design${ref}`,
        html: emailShell(`Your design is in review, ${first}.`, `<p>Bimpe is looking through your custom wig design${c.summary ? ` — <b>${esc(c.summary)}</b>` : ""}. We'll come back to you with a personal quote, usually within 1–2 business days.</p>${track}${foot}`),
      };
    case "quote_sent":
      return {
        subject: `Your custom wig quote${ref}`,
        html: emailShell(`Your quote is ready, ${first}.`, `<p>We've prepared your personal quote for your custom wig${ref}. You'll find the details from Bimz in your inbox — reply to accept or ask anything. Nothing is charged until you agree.</p>${track}${foot}`),
      };
    case "accepted":
      return {
        subject: `Thank you — your custom wig is going ahead${ref}`,
        html: emailShell(`Wonderful, ${first}.`, `<p>Thank you for accepting your quote. We'll send a secure invoice to confirm your order, then your piece goes into production. We'll keep you updated at every step.</p>${track}${foot}`),
      };
    case "declined":
      return {
        subject: `About your custom wig request${ref}`,
        html: emailShell(`Thank you, ${first}.`, `<p>Thank you for designing a custom piece with us. This request is now closed — whenever you'd like to try another design or talk it through, we're here.</p>${button(`${c.site}/builder`, "Design another")}${foot}`),
      };
    default:
      return null;
  }
}

export async function sendStatusEmail(to: string, kind: string, ref: Record<string, unknown>, msg: { subject: string; html: string }): Promise<SendResult> {
  return sendEmail({ to, kind, ref, subject: msg.subject, html: msg.html });
}

type ShipCtx = { name: string; orderName?: string | null; carrier?: string | null; tracking?: string | null; eta?: string | null; trackLink?: string | null; carrierLink?: { label: string; url: string } | null };

/** Shipping updates (one per forward move). "Delivered" uses the existing arrival/review email. */
export function shippingStatusEmail(status: string, c: ShipCtx): { subject: string; html: string } | null {
  const first = esc((c.name || "").trim().split(" ")[0] || "there");
  const order = c.orderName ? ` ${esc(c.orderName)}` : "";
  const trackBtn = c.trackLink ? button(c.trackLink, "Track your order") : "";
  const parcel =
    c.tracking || c.carrier
      ? `<p style="margin:10px 0 0">${c.carrier ? `<b>Carrier:</b> ${esc(c.carrier)}<br/>` : ""}${c.tracking ? `<b>Tracking number:</b> ${esc(c.tracking)}<br/>` : ""}${c.eta ? `<b>Estimated delivery:</b> ${esc(c.eta)}` : ""}</p>${c.carrierLink ? `<p style="margin:6px 0 0"><a href="${esc(c.carrierLink.url)}">Track with ${esc(c.carrierLink.label)}</a></p>` : ""}`
      : "";
  switch (status) {
    case "approved":
      return { subject: `Your Bimz order${order} passed its quality check`, html: emailShell(`Good news, ${first}.`, `<p>Your piece has passed our quality check and is being prepared to ship. We'll let you know as soon as it's on its way.</p>${trackBtn}${foot}`) };
    case "ready_for_dispatch":
      return { subject: `Your Bimz order${order} is packed`, html: emailShell(`All packed, ${first}.`, `<p>Your piece is packed and ready to ship. You'll get tracking details the moment it leaves us.</p>${trackBtn}${foot}`) };
    case "dispatched":
      return { subject: `Your Bimz order${order} is on its way`, html: emailShell(`It's on its way, ${first}!`, `<p>Your order has left us and is heading to you.</p>${parcel}${trackBtn}${foot}`) };
    case "in_transit":
      return { subject: `Your Bimz order${order} is in transit`, html: emailShell(`On the move, ${first}.`, `<p>Your parcel is with the carrier and making its way to you.</p>${parcel}${trackBtn}${foot}`) };
    case "out_for_delivery":
      return { subject: `Your Bimz order${order} is out for delivery`, html: emailShell(`Arriving today, ${first}.`, `<p>Your parcel is out for delivery and should reach you today.</p>${parcel}${trackBtn}${foot}`) };
    default:
      return null;
  }
}
