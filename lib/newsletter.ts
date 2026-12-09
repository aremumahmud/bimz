import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendBatch } from "@/lib/email/resend";
import { buildNewsletterHtml } from "@/lib/email/template";

export type Subscriber = { id: string; email: string; name: string | null; source: string | null; subscribed: boolean; created_at: string };

/** Add or re-activate a subscriber (idempotent by email). */
export async function subscribe(email: string, name?: string, source = "form"): Promise<{ ok: boolean; error?: string }> {
  const clean = email.trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(clean)) return { ok: false, error: "Invalid email" };
  const db = createAdminClient();
  const { data: existing } = await db.from("newsletter_subscribers").select("subscribed").eq("email", clean).maybeSingle();
  if (existing) return { ok: true }; // already on the list (or opted out — never re-subscribed silently)
  const { error } = await db
    .from("newsletter_subscribers")
    .insert({ email: clean, name: name?.replace(/<[^>]*>?/g, "").trim().slice(0, 120) || null, source: ["form", "signup", "footer", "checkout"].includes(source) ? source : "form", subscribed: true });
  return error && !/duplicate/i.test(error.message) ? { ok: false, error: "Couldn't subscribe right now." } : { ok: true };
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

/** Plain-text version of the HTML (spam filters favour emails that have one). */
function toText(html: string): string {
  return html
    .replace(/<(br|\/p|\/h[1-6]|\/li)\s*\/?>/gi, "\n")
    .replace(/<li[^>]*>/gi, "• ")
    .replace(/<a [^>]*href="([^"]+)"[^>]*>(.*?)<\/a>/gi, "$2 ($1)")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#39;/g, "'").replace(/&quot;/g, '"')
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Send a campaign to all subscribed addresses, 100 per batch. Records it in newsletter_campaigns. */
export async function sendCampaign(opts: {
  subject: string;
  html: string;
  baseUrl: string;
  createdBy?: string;
}): Promise<{ sent: number; failed: number; audience: number; campaignId: string | null; error?: string }> {
  const db = createAdminClient();
  const { data: subs } = await db.from("newsletter_subscribers").select("email, name, unsub_token").eq("subscribed", true);
  const audience = subs?.length ?? 0;

  const { data: camp } = await db
    .from("newsletter_campaigns")
    .insert({ subject: opts.subject, html: opts.html, audience_count: audience, status: "sending", created_by: opts.createdBy ?? null })
    .select("id")
    .maybeSingle();

  const text = toText(opts.html);
  let sent = 0;
  let failed = 0;
  let lastError: string | undefined;
  const list = subs ?? [];
  for (let i = 0; i < list.length; i += 100) {
    const chunk = list.slice(i, i + 100).map((s) => {
      const unsub = `${opts.baseUrl}/api/newsletter/unsubscribe?token=${s.unsub_token}`;
      return {
        to: s.email,
        subject: opts.subject,
        html: buildNewsletterHtml(opts.subject, opts.html, unsub),
        text: `${text}\n\n—\nYou're receiving this as a Bimz Insider. Unsubscribe: ${unsub}`,
        // One-click unsubscribe (Gmail/Yahoo bulk-sender requirement).
        headers: { "List-Unsubscribe": `<${unsub}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
      };
    });
    const r = await sendBatch(chunk, { kind: "newsletter", ref: { campaignId: camp?.id ?? null } });
    sent += r.sent;
    failed += r.failed;
    if (r.error) lastError = r.error;
    if (i + 100 < list.length) await new Promise((res) => setTimeout(res, 600)); // stay under Resend's rate limit
  }

  if (camp?.id) {
    await db.from("newsletter_campaigns").update({ status: failed && !sent ? "failed" : "sent", sent_count: sent, sent_at: new Date().toISOString() }).eq("id", camp.id);
  }
  return { sent, failed, audience, campaignId: camp?.id ?? null, error: lastError };
}

export type ImportRow = { email: string; name?: string | null };

/** Add imported contacts. Never re-subscribes someone who unsubscribed. */
export async function importSubscribers(rows: ImportRow[], source = "import"): Promise<{ added: number; updated: number; alreadySubscribed: number; skippedUnsubscribed: number; invalid: number }> {
  const db = createAdminClient();
  const seen = new Map<string, string | null>();
  let invalid = 0;
  for (const r of rows) {
    const email = String(r.email ?? "").trim().toLowerCase();
    if (!/^[^@\s,;<>]+@[^@\s,;<>]+\.[a-z]{2,}$/i.test(email) || email.length > 254) { invalid++; continue; }
    const name = r.name ? String(r.name).replace(/<[^>]*>/g, "").trim().slice(0, 120) || null : null;
    if (!seen.has(email) || (!seen.get(email) && name)) seen.set(email, name);
  }
  const emails = [...seen.keys()];
  const existing = new Map<string, { name: string | null; subscribed: boolean }>();
  for (let i = 0; i < emails.length; i += 500) {
    const { data } = await db.from("newsletter_subscribers").select("email, name, subscribed").in("email", emails.slice(i, i + 500));
    for (const e of data ?? []) existing.set(e.email, { name: e.name, subscribed: e.subscribed });
  }
  const fresh = emails.filter((e) => !existing.has(e)).map((email) => ({ email, name: seen.get(email) ?? null, source, subscribed: true }));
  for (let i = 0; i < fresh.length; i += 500) {
    await db.from("newsletter_subscribers").upsert(fresh.slice(i, i + 500), { onConflict: "email", ignoreDuplicates: true });
  }
  // Fill in missing names for people already on the list (doesn't change their subscription).
  let updated = 0;
  for (const [email, cur] of existing) {
    const name = seen.get(email);
    if (name && !cur.name) {
      await db.from("newsletter_subscribers").update({ name }).eq("email", email);
      updated++;
    }
  }
  const already = [...existing.values()];
  return {
    added: fresh.length,
    updated,
    alreadySubscribed: already.filter((x) => x.subscribed).length,
    skippedUnsubscribed: already.filter((x) => !x.subscribed).length,
    invalid,
  };
}
