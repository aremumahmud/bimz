import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { sendEmail } from "@/lib/email/resend";
import { emailShell } from "@/lib/email/template";

// Customer-facing transactional emails fired from journey event handlers.
// Centralised so both the admin actions and Shopify webhooks produce the same
// mails. All are best-effort — a missing email address just skips silently.

export function siteUrl(): string {
  // SITE_URL is read at runtime (per environment, e.g. staging); NEXT_PUBLIC_SITE_URL may be fixed at build time.
  return (process.env.SITE_URL || process.env.NEXT_PUBLIC_SITE_URL || "https://bimzhair.com").replace(/\/$/, "");
}

const escN = (v: unknown) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const BTN = "display:inline-block;background:#1B0E17;color:#fff;text-decoration:none;padding:12px 24px;border-radius:999px;font-weight:bold";

/** Look up the customer's email + first name: their account, else (guests) the
 *  email and name on the consultation booking linked to the order journey. */
export async function customerContact(
  db: SupabaseClient,
  userId: string | null | undefined,
  orderJourneyId?: string | null,
): Promise<{ email: string; firstName: string } | null> {
  const first = (n?: string | null) => (n || "").replace(/<[^>]*>?/g, "").trim().split(" ")[0] || "there";
  if (userId) {
    const { data } = await db.from("profiles").select("email, full_name").eq("id", userId).maybeSingle();
    if (data?.email) return { email: data.email as string, firstName: first(data.full_name as string) };
  }
  if (orderJourneyId) {
    const { data: j } = await db.from("order_journeys").select("consultation_id").eq("id", orderJourneyId).maybeSingle();
    if (j?.consultation_id) {
      const { data: bk } = await db.from("bookings").select("details").eq("id", j.consultation_id).maybeSingle();
      const d = (bk?.details ?? {}) as { email?: string; fullName?: string };
      if (d.email) return { email: d.email, firstName: first(d.fullName) };
    }
  }
  return null;
}

export async function sendOrderConfirmation(db: SupabaseClient, userId: string | null, orderName?: string) {
  const c = await customerContact(db, userId);
  if (!c) return;
  await sendEmail({
    to: c.email,
    subject: `We've got your order${orderName ? ` ${orderName}` : ""}`,
    html: emailShell(
      `Thank you, ${escN(c.firstName)}.`,
      `<p>Your order${orderName ? ` <b>${escN(orderName)}</b>` : ""} is confirmed and we've started preparing it. We'll email you the moment it ships, with tracking.</p>
       <p>You can follow every stage from your account:</p>
       <p><a href="${siteUrl()}/profile" style="${BTN}">View my order</a></p>
       <p style="font-size:13px;color:#9a93a3">Questions? Reply here or call +1 (832) 359-9658.</p>`,
    ),
  });
}

export async function sendDispatchEmail(
  db: SupabaseClient,
  userId: string | null,
  opts: { carrier?: string | null; tracking?: string | null },
) {
  const c = await customerContact(db, userId);
  if (!c) return;
  const trackBlock = opts.tracking
    ? `<p>Carrier: <b>${escN(opts.carrier || "Courier")}</b><br/>Tracking number: <b>${escN(opts.tracking)}</b></p>
       <p><a href="https://www.google.com/search?q=${encodeURIComponent(`${opts.carrier || ""} tracking ${opts.tracking ?? ""}`)}" style="${BTN}">Track my parcel</a></p>`
    : `<p>We'll share tracking details shortly.</p>`;
  await sendEmail({
    to: c.email,
    subject: "Your Bimz Hair order is on its way",
    html: emailShell(`It's shipped, ${escN(c.firstName)}!`, `<p>Your order has left us and is heading your way.</p>${trackBlock}`),
  });
}

/** Create a review token for the journey and email the customer a request. */
export async function sendReviewRequest(db: SupabaseClient, userId: string | null, orderJourneyId: string | null) {
  // Account holders and guests alike (guests via their consultation booking).
  const c = await customerContact(db, userId, orderJourneyId);
  if (!c) return;
  const { data: review } = await db
    .from("reviews")
    .insert({ order_journey_id: orderJourneyId, user_id: userId, name: c.firstName, status: "requested" })
    .select("token")
    .maybeSingle();
  const { data: oj } = orderJourneyId ? await db.from("order_journeys").select("shopify_order_name").eq("id", orderJourneyId).maybeSingle() : { data: null };
  const order = oj?.shopify_order_name ? ` ${oj.shopify_order_name}` : "";
  const site = siteUrl();
  const reviewLink = review?.token ? `${site}/review/${review.token}` : null;
  await sendEmail({
    to: c.email,
    kind: "shipping_delivered",
    ref: { orderJourneyId },
    subject: `Your Bimz order${order} has arrived`,
    html: emailShell(
      `It's arrived, ${escN(c.firstName)}!`,
      `<p>Your order${order} has been delivered. We hope you love it.</p>
       <p style="margin:16px 0 6px"><b>A few things to know</b></p>
       <ul style="margin:0 0 14px;padding-left:18px">
         <li>Store your piece on a stand and keep it out of direct heat.</li>
         <li>Wash every 8–10 wears, and use a heat protectant when styling.</li>
         <li>Fit adjustments are always free — if anything feels off, book an aftercare visit and we'll put it right.</li>
       </ul>
       <p><a href="${site}/booking?purpose=aftercare" style="color:#4A1F30;font-weight:bold">Book an aftercare visit</a></p>
       <p style="font-size:13px;color:#7A7066">We'll check in with you in about five days to make sure everything feels right.</p>
       ${reviewLink ? `<p style="margin-top:20px">Once you've worn it, we'd love to hear what you think — it helps other clients choose with confidence.</p><p><a href="${reviewLink}" style="${BTN}">Leave a review</a></p>` : ""}
       <p style="font-size:13px;color:#9a93a3;margin-top:18px">Questions? Reply to this email or call +1 (832) 359-9658.</p>`,
    ),
  });
}
