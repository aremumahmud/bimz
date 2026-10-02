import type { ClientProfile } from "@/context/ClientContext";

/** §6: Section 4/5 (hair today, scalp) show only for the medical/both/not-sure pathway. */
export function isMedicalPath(lookingFor?: string): boolean {
  return !lookingFor || ["Medical or hair-loss support", "Both", "Not sure yet"].includes(lookingFor);
}

/** §12 order gate + §11 readiness badge: "Ready" = F1 Submitted and F2 Signed. */
export function readiness(profile: ClientProfile): { f1: boolean; f2: boolean; ready: boolean; missing: string[] } {
  const f1 = !!profile.completed?.intake;
  const f2 = !!profile.signedConsultConsent;
  const missing: string[] = [];
  if (!f1) missing.push("intake");
  if (!f2) missing.push("consent");
  return { f1, f2, ready: f1 && f2, missing };
}

/** Any Section 4/5/9.2 answer given → §11.2 health-use consent is required. */
export function hasHealthAnswers(p: ClientProfile): boolean {
  return Boolean(
    p.hairToday || p.hairCause || p.treatmentTiming || p.hairElse ||
    p.scalpFeel?.length || p.sensitivities?.length || p.avoidArea || p.hearPrescription,
  );
}
