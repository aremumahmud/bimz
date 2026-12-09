import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import type { IntakeRecord } from "@/components/admin/IntakeAnswers";
import type { ConsentRow } from "@/components/admin/ConsentsPanel";

/* Data shared by the consultations list and the consultation page, so their
   readiness ticks always agree: intake received, consultation consent and
   (for medical) cranial consent — matched by booking, account or email. */

const like = (email: string) => email.toLowerCase().replace(/[\\%_]/g, (c) => `\\${c}`);

export type Readiness = { intake: boolean; consent: boolean; cranial: boolean };

export async function clientForms(o: { bookingId: string; userId: string | null; email: string | null }) {
  const db = createAdminClient();
  let intake: IntakeRecord | null = null;
  const base = () => db.from("form_submissions").select("id, created_at, client_name, data").eq("type", "intake").order("created_at", { ascending: false }).limit(1);
  const tries = [
    base().eq("data->>bookingId", o.bookingId),
    ...(o.userId ? [base().eq("client_user_id", o.userId)] : []),
    ...(o.email ? [base().ilike("data->>email", like(o.email))] : []),
  ];
  for (const q of tries) {
    const { data } = await q;
    if (data?.[0]) {
      intake = data[0] as IntakeRecord;
      break;
    }
  }

  const seen = new Map<string, ConsentRow>();
  const cols = "id, type, signed_name, on_behalf, signed_at, payload";
  if (o.userId) {
    const { data } = await db.from("consents").select(cols).eq("user_id", o.userId).order("signed_at", { ascending: false }).limit(50);
    for (const r of (data as ConsentRow[]) ?? []) seen.set(r.id, r);
  }
  if (o.email) {
    const { data } = await db.from("consents").select(cols).ilike("payload->>email", like(o.email)).order("signed_at", { ascending: false }).limit(50);
    for (const r of (data as ConsentRow[]) ?? []) seen.set(r.id, r);
  }
  const consents = [...seen.values()].sort((a, b) => b.signed_at.localeCompare(a.signed_at));
  return { intake, consents };
}

/** Readiness for many bookings at once (the list page). */
export async function readinessFor(rows: { id: string; user_id: string | null; email: string | null }[]): Promise<Map<string, Readiness>> {
  const db = createAdminClient();
  const ids = rows.map((r) => r.id);
  const users = [...new Set(rows.map((r) => r.user_id).filter((x): x is string => !!x))];
  const emails = [...new Set(rows.map((r) => r.email?.toLowerCase()).filter((x): x is string => !!x))];
  const out = new Map<string, Readiness>();
  if (!rows.length) return out;

  const [byBooking, byUser, byEmail, cUser, cEmail] = await Promise.all([
    db.from("form_submissions").select("data").eq("type", "intake").in("data->>bookingId", ids),
    users.length ? db.from("form_submissions").select("client_user_id").eq("type", "intake").in("client_user_id", users) : Promise.resolve({ data: [] }),
    emails.length ? db.from("form_submissions").select("data").eq("type", "intake").in("data->>email", emails) : Promise.resolve({ data: [] }),
    users.length ? db.from("consents").select("user_id, type").in("user_id", users) : Promise.resolve({ data: [] }),
    emails.length ? db.from("consents").select("type, payload").in("payload->>email", emails) : Promise.resolve({ data: [] }),
  ]);
  const intakeBooking = new Set(((byBooking.data ?? []) as { data: { bookingId?: string } }[]).map((r) => r.data?.bookingId));
  const intakeUser = new Set(((byUser.data ?? []) as { client_user_id: string }[]).map((r) => r.client_user_id));
  const intakeEmail = new Set(((byEmail.data ?? []) as { data: { email?: string } }[]).map((r) => r.data?.email?.toLowerCase()));
  const consentKey = (who: string, type: string) => `${who}|${type}`;
  const signed = new Set<string>();
  for (const r of (cUser.data ?? []) as { user_id: string; type: string }[]) signed.add(consentKey(r.user_id, r.type));
  for (const r of (cEmail.data ?? []) as { type: string; payload: { email?: string } }[]) if (r.payload?.email) signed.add(consentKey(r.payload.email.toLowerCase(), r.type));

  for (const r of rows) {
    const em = r.email?.toLowerCase() ?? "";
    const has = (t: string) => (r.user_id ? signed.has(consentKey(r.user_id, t)) : false) || (em ? signed.has(consentKey(em, t)) : false);
    out.set(r.id, {
      intake: intakeBooking.has(r.id) || (r.user_id ? intakeUser.has(r.user_id) : false) || (em ? intakeEmail.has(em) : false),
      consent: has("consult_fitting"),
      cranial: has("cranial_prosthesis"),
    });
  }
  return out;
}
