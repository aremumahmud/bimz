import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { sendEmail } from "@/lib/email/resend";
import { emailShell } from "@/lib/email/template";

// Customer-facing transactional emails fired from journey event handlers.
// Centralised so both the admin actions and Shopify webhooks produce the same
// mails. All are best-effort — a missing email address just skips silently.

export function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || "https://bimzhair.com").replace(/\/$/, "");
}

const BTN = "display:inline-block;background:#7a55d6;color:#fff;text-decoration:none;padding:12px 24px;border-radius:999px;font-weight:bold";

/** Look up the customer's email + first name for a journey. */
export async function customerContact(
  db: SupabaseClient,
  userId: string | null | undefined,
): Promise<{ email: string; firstName: string } | null> {
  if (!userId) return null;
  const { data } = await db.from("profiles").select("email, full_name").eq("id", userId).maybeSingle();
  if (!data?.email) return null;
  return { email: data.email as string, firstName: ((data.full_name as string) || "").split(" ")[0] || "there" };
}

export async function sendOrderConfirmation(db: SupabaseClient, userId: string | null, orderName?: string) {
  const c = await customerContact(db, userId);
  if (!c) return;
  await sendEmail({
    to: c.email,
    subject: `We've got your order${orderName ? ` ${orderName}` : ""}`,
    html: emailShell(
      `Thank you, ${c.firstName}.`,
      `<p>Your order${orderName ? ` <b>${orderName}</b>` : ""} is confirmed and we've started preparing it. We'll email you the moment it ships, with tracking.</p>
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
    ? `<p>Carrier: <b>${opts.carrier || "Courier"}</b><br/>Tracking number: <b>${opts.tracking}</b></p>
       <p><a href="https://www.google.com/search?q=${encodeURIComponent(`${opts.carrier || ""} tracking ${opts.tracking}`)}" style="${BTN}">Track my parcel</a></p>`
    : `<p>We'll share tracking details shortly.</p>`;
  await sendEmail({
    to: c.email,
    subject: "Your Bimz Hair order is on its way",
    html: emailShell(`It's shipped, ${c.firstName}!`, `<p>Your order has left us and is heading your way.</p>${trackBlock}`),
  });
}

/** Create a review token for the journey and email the customer a request. */
export async function sendReviewRequest(db: SupabaseClient, userId: string | null, orderJourneyId: string | null) {
  const c = await customerContact(db, userId);
  if (!c) return;
  const { data: review } = await db
    .from("reviews")
    .insert({ order_journey_id: orderJourneyId, user_id: userId, name: c.firstName, status: "requested" })
    .select("token")
    .maybeSingle();
  if (!review?.token) return;
  const link = `${siteUrl()}/review/${review.token}`;
  await sendEmail({
    to: c.email,
    subject: "How's your Bimz Hair piece?",
    html: emailShell(
      `We'd love your thoughts, ${c.firstName}.`,
      `<p>We hope you're loving your new piece. Your experience helps other clients — and us. Would you share a quick review?</p>
       <p><a href="${link}" style="${BTN}">Leave a review</a></p>
       <p style="font-size:13px;color:#9a93a3">Takes less than a minute.</p>`,
    ),
  });
}
