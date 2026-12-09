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

export async function sendEmail(opts: { to: string; subject: string; html: string; text?: string; headers?: Record<string, string>; replyTo?: string; kind?: string; ref?: Record<string, unknown> }): Promise<SendResult> {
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
        ...(opts.text ? { text: opts.text } : {}),
        ...(opts.headers ? { headers: opts.headers } : {}),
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

export type BatchMessage = { to: string; subject: string; html: string; text?: string; headers?: Record<string, string>; replyTo?: string };

/** Send up to 100 emails in one Resend call (newsletters). Logs each one. */
export async function sendBatch(messages: BatchMessage[], meta: { kind?: string; ref?: Record<string, unknown> } = {}): Promise<{ sent: number; failed: number; error?: string }> {
  if (!messages.length) return { sent: 0, failed: 0 };
  if (!KEY) {
    for (const m of messages) await logEmail({ to: m.to, subject: m.subject, kind: meta.kind, status: "failed", error: "RESEND_API_KEY not set", ref: meta.ref });
    return { sent: 0, failed: messages.length, error: "RESEND_API_KEY not set" };
  }
  try {
    const res = await fetch("https://api.resend.com/emails/batch", {
      method: "POST",
      headers: { Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify(
        messages.map((m) => ({
          from: FROM,
          to: [m.to],
          subject: m.subject,
          html: m.html,
          ...(m.text ? { text: m.text } : {}),
          ...(m.headers ? { headers: m.headers } : {}),
          ...(m.replyTo ? { reply_to: m.replyTo } : {}),
        })),
      ),
    });
    const body = (await res.json().catch(() => ({}))) as { data?: { id: string }[]; message?: string };
    if (!res.ok) {
      const error = body.message || `Resend HTTP ${res.status}`;
      for (const m of messages) await logEmail({ to: m.to, subject: m.subject, kind: meta.kind, status: "failed", error, ref: meta.ref });
      return { sent: 0, failed: messages.length, error };
    }
    const ids = body.data ?? [];
    await Promise.all(messages.map((m, i) => logEmail({ to: m.to, subject: m.subject, kind: meta.kind, status: "sent", ref: meta.ref, providerId: ids[i]?.id })));
    return { sent: messages.length, failed: 0 };
  } catch (e) {
    for (const m of messages) await logEmail({ to: m.to, subject: m.subject, kind: meta.kind, status: "failed", error: String(e), ref: meta.ref });
    return { sent: 0, failed: messages.length, error: String(e) };
  }
}

export { emailShell } from "./template";
