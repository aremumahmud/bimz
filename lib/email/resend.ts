import "server-only";

// Transactional email via Resend's REST API (no SDK dependency).
// Gracefully no-ops (returns {ok:false, skipped}) when unconfigured so flows
// don't crash in dev before RESEND_API_KEY is set.

const KEY = process.env.RESEND_API_KEY;
const FROM = process.env.RESEND_FROM || "Bimz Hair <onboarding@resend.dev>";

export function emailConfigured(): boolean {
  return Boolean(KEY);
}

export type SendResult = { ok: boolean; id?: string; skipped?: boolean; error?: string };

// Record every attempt (sent or failed) so nothing is silently lost and failures
// are visible/retryable from the admin. Best-effort; never throws.
async function logEmail(entry: { to: string; subject: string; kind?: string; status: "sent" | "failed"; error?: string; ref?: Record<string, unknown>; providerId?: string }) {
  try {
    const { createAdminClient } = await import("@/lib/supabase/admin");
    await createAdminClient().from("email_log").insert({
      to_addr: entry.to,
      subject: entry.subject,
      kind: entry.kind ?? null,
      status: entry.status,
      error: entry.error ?? null,
      ref: entry.ref ?? {},
      provider_id: entry.providerId ?? null,
    });
  } catch {
    /* logging must never break a send path */
  }
}

export async function sendEmail(opts: { to: string; subject: string; html: string; replyTo?: string; kind?: string; ref?: Record<string, unknown> }): Promise<SendResult> {
  if (!KEY) {
    await logEmail({ to: opts.to, subject: opts.subject, kind: opts.kind, status: "failed", error: "RESEND_API_KEY not set", ref: opts.ref });
    return { ok: false, skipped: true, error: "RESEND_API_KEY not set" };
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: FROM,
        to: [opts.to],
        subject: opts.subject,
        html: opts.html,
        ...(opts.replyTo ? { reply_to: opts.replyTo } : {}),
      }),
    });
    const body = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
    if (!res.ok) {
      await logEmail({ to: opts.to, subject: opts.subject, kind: opts.kind, status: "failed", error: body.message || `Resend HTTP ${res.status}`, ref: opts.ref });
      return { ok: false, error: body.message || `Resend HTTP ${res.status}` };
    }
    await logEmail({ to: opts.to, subject: opts.subject, kind: opts.kind, status: "sent", ref: opts.ref, providerId: body.id });
    return { ok: true, id: body.id };
  } catch (e) {
    await logEmail({ to: opts.to, subject: opts.subject, kind: opts.kind, status: "failed", error: String(e), ref: opts.ref });
    return { ok: false, error: String(e) };
  }
}

export { emailShell } from "./template";
