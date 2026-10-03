import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

// Server-side enforcement of the §12 medical order gate. The client UI hint in
// lib/formStatus.ts is advisory; THIS is the authoritative check used before any
// medical order/invoice is created, so a direct API call can't bypass it.

export type Readiness = { ready: boolean; f1: boolean; f2: boolean; missing: string[] };

/** Compute F1 (intake submitted) + F2 (consult consent signed) for a user. */
export async function getReadiness(userId: string | null | undefined): Promise<Readiness> {
  if (!userId) return { ready: false, f1: false, f2: false, missing: ["account", "intake", "consent"] };
  const db = createAdminClient();
  const { data } = await db.from("profiles").select("data").eq("id", userId).maybeSingle();
  const profile = (data?.data as { completed?: { intake?: boolean }; signedConsultConsent?: boolean }) ?? {};

  // F2 is satisfied by either the profile flag or a durable consent record.
  const { count: consentCount } = await db
    .from("consents")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("type", "consult_fitting");

  const f1 = !!profile.completed?.intake;
  const f2 = !!profile.signedConsultConsent || (consentCount ?? 0) > 0;
  const missing: string[] = [];
  if (!f1) missing.push("intake");
  if (!f2) missing.push("consent");
  return { ready: f1 && f2, f1, f2, missing };
}

/** Is this booking/consultation a medical pathway? */
export async function isMedicalBooking(bookingId: string | null | undefined): Promise<boolean> {
  if (!bookingId) return false;
  const db = createAdminClient();
  const { data } = await db.from("bookings").select("is_medical").eq("id", bookingId).maybeSingle();
  return !!data?.is_medical;
}
