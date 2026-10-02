import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendEmail } from "@/lib/email/resend";
import { buildNewsletterHtml } from "@/lib/email/template";

export type Subscriber = { id: string; email: string; name: string | null; source: string | null; subscribed: boolean; created_at: string };

/** Add or re-activate a subscriber (idempotent by email). */
export async function subscribe(email: string, name?: string, source = "form"): Promise<{ ok: boolean; error?: string }> {
  const clean = email.trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(clean)) return { ok: false, error: "Invalid email" };
  const db = createAdminClient();
  const { error } = await db
    .from("newsletter_subscribers")
    .upsert({ email: clean, name: name?.trim() || null, source, subscribed: true }, { onConflict: "email" });
  return error ? { ok: false, error: error.message } : { ok: true };
}

export async function unsubscribe(token: string): Promise<boolean> {
  const db = createAdminClient();
  const { error, count } = await db
    .from("newsletter_subscribers")
    .update({ subscribed: false }, { count: "exact" })
    .eq("unsub_token", token);
  return !error && (count ?? 0) > 0;
}

export async function subscriberStats(): Promise<{ total: number; subscribed: number }> {
  const db = createAdminClient();
  const [{ count: total }, { count: subscribed }] = await Promise.all([
    db.from("newsletter_subscribers").select("id", { count: "exact", head: true }),
    db.from("newsletter_subscribers").select("id", { count: "exact", head: true }).eq("subscribed", true),
  ]);
  return { total: total ?? 0, subscribed: subscribed ?? 0 };
}

/** Send a campaign to all subscribed addresses. Records it in newsletter_campaigns. */
export async function sendCampaign(opts: {
  subject: string;
  html: string;
  baseUrl: string;
  createdBy?: string;
}): Promise<{ sent: number; audience: number; campaignId: string | null; error?: string }> {
  const db = createAdminClient();
  const { data: subs } = await db
    .from("newsletter_subscribers")
    .select("email, name, unsub_token")
    .eq("subscribed", true);
  const audience = subs?.length ?? 0;

  const { data: camp } = await db
    .from("newsletter_campaigns")
    .insert({ subject: opts.subject, html: opts.html, audience_count: audience, status: "sending", created_by: opts.createdBy ?? null })
    .select("id")
    .maybeSingle();

  let sent = 0;
  for (const s of subs ?? []) {
    const unsub = `${opts.baseUrl}/api/newsletter/unsubscribe?token=${s.unsub_token}`;
    const html = buildNewsletterHtml(opts.subject, opts.html, unsub);
    const r = await sendEmail({ to: s.email, subject: opts.subject, html });
    if (r.ok) sent++;
  }

  if (camp?.id) {
    await db.from("newsletter_campaigns").update({ status: "sent", sent_count: sent, sent_at: new Date().toISOString() }).eq("id", camp.id);
  }
  return { sent, audience, campaignId: camp?.id ?? null };
}
