"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { createClient } from "@/lib/supabase/client";

/**
 * A single, shared client profile that every form reads from and writes to.
 * Signed in → persisted to the Supabase `profiles.data` JSONB (syncs across
 * devices). Signed out → kept in a guest localStorage bucket and migrated up on
 * first sign-in. The public API (profile/patch/markDone/reset) is unchanged.
 */
export interface ClientProfile {
  // About you (intake §1)
  fullName?: string;
  preferredName?: string;
  email?: string;
  mobile?: string;
  contactMethod?: "Email" | "Text message" | "Phone call";
  voicemailOk?: "Yes" | "General";
  cityState?: string;
  completedBy?: "self" | "helper";
  helperName?: string;
  helperRelationship?: string;
  helperContact?: string;
  isMinor?: "No" | "Yes";
  hearAbout?: string;
  dob?: string;

  // Appointment (from booking §2)
  appointmentType?: string;
  appointmentWhen?: string;
  comfort?: string[];
  comfortNote?: string;

  // What you're looking for (§3) / style (§7)
  lookingFor?: string;
  /** My Bimz view the client chose ("medical" = hair-loss care, "fashion" = personal style). */
  focus?: "medical" | "fashion";
  hopes?: string;
  styleLook?: string;
  styleLength?: string;
  styleTexture?: string;
  styleColour?: string[];
  stylePriorities?: string[];

  // Hair today / scalp (§4, §5)
  hairToday?: string;
  hairCause?: string;
  treatmentTiming?: string;
  treatmentDate?: string;
  hairElse?: string;
  scalpFeel?: string[];
  sensitivities?: string[];
  sensitivityNote?: string;
  avoidAdhesive?: string;
  avoidArea?: string;
  avoidAreaDesc?: string;

  // Wig experience (§6)
  wigExperience?: string;
  wigLiked?: string;
  wigTypes?: string[];
  headMeasurement?: string;
  measureAtVisit?: boolean;

  // Budget & timing (§8)
  budget?: string;
  budgetDiscuss?: boolean;
  wearBy?: string;
  wearByDate?: string;
  anythingElse?: string;
  hearPrescription?: string;

  // Paying (§9)
  payment?: string[];

  // Insurance billing (form 07)
  planType?: string;
  planName?: string;
  memberId?: string;
  groupNo?: string;

  // Intake insurance & prescription (optional, medical path — intake form sections 2–3)
  subscriberOther?: "No" | "Yes";
  subscriberName?: string;
  subscriberRelationship?: string;
  subscriberDob?: string;
  secondaryInsurance?: "No" | "Yes";
  diagnosisHairLoss?: "No" | "Yes";
  diagnosisText?: string;
  prescriptionProsthesis?: "No" | "Yes";
  physicianName?: string;
  physicianPhone?: string;
  physicianNpi?: string;

  // Consents / acknowledgements
  ackPrivacy?: boolean;
  /** When the client acknowledged receiving the Notice of Privacy Practices (ISO time). */
  ackPrivacyAt?: string;
  ackHealthUse?: boolean;
  ackAccuracy?: boolean;
  joinInsider?: boolean;
  signedConsultConsent?: boolean;
  repAuthority?: boolean;
  photoA?: "Yes" | "No";
  photoBShare?: "Yes" | "No";
  signedBilling?: boolean;
  /** Health Information Disclosure Authorization (what may be shared, with whom, why, how). */
  disclosure?: { may: string[]; who: string; purpose: string; how: string; signedAt: string };

  // completion flags per document
  completed?: Record<string, boolean>;
}

type ClientCtx = {
  profile: ClientProfile;
  ready: boolean;
  patch: (p: Partial<ClientProfile>) => void;
  markDone: (formId: string) => void;
  reset: () => void;
};

const Ctx = createContext<ClientCtx | null>(null);
const GUEST_KEY = "bimz-client-guest";

export function ClientProvider({ children }: { children: React.ReactNode }) {
  const { user, ready: authReady } = useAuth();
  const [supabase] = useState(() => createClient());
  const [profile, setProfile] = useState<ClientProfile>({});
  const [ready, setReady] = useState(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const persist = useCallback(
    async (prof: ClientProfile, uid: string) => {
      await supabase.from("profiles").upsert({
        id: uid,
        data: prof,
        email: prof.email ?? null,
        full_name: prof.fullName ?? null,
        updated_at: new Date().toISOString(),
      });
    },
    [supabase],
  );

  // Load whenever auth state settles.
  useEffect(() => {
    if (!authReady) return;
    let active = true;
    setReady(false);
    (async () => {
      if (user) {
        const { data } = await supabase.from("profiles").select("data").eq("id", user.id).maybeSingle();
        let prof: ClientProfile = (data?.data as ClientProfile) || {};
        const migratedFromGuest = Object.keys(prof).length === 0;
        if (migratedFromGuest) {
          try {
            const raw = localStorage.getItem(GUEST_KEY);
            if (raw) prof = JSON.parse(raw);
          } catch {
            /* ignore */
          }
        }
        if (!prof.fullName && user.name) prof.fullName = user.name;
        if (!prof.email && user.email) prof.email = user.email;
        if (!active) return;
        setProfile(prof);
        setReady(true);
        if (migratedFromGuest) void persist(prof, user.id);
      } else {
        let prof: ClientProfile = {};
        try {
          const raw = localStorage.getItem(GUEST_KEY);
          if (raw) prof = JSON.parse(raw);
        } catch {
          /* ignore */
        }
        if (!active) return;
        setProfile(prof);
        setReady(true);
      }
    })();
    return () => {
      active = false;
    };
  }, [authReady, user, supabase, persist]);

  // Persist on change: debounced upsert for accounts, immediate for guests.
  useEffect(() => {
    if (!ready) return;
    if (user) {
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => void persist(profile, user.id), 600);
    } else {
      try {
        localStorage.setItem(GUEST_KEY, JSON.stringify(profile));
      } catch {
        /* ignore */
      }
    }
  }, [profile, ready, user, persist]);

  const patch = useCallback((p: Partial<ClientProfile>) => setProfile((prev) => ({ ...prev, ...p })), []);
  const markDone = useCallback(
    (formId: string) => setProfile((prev) => ({ ...prev, completed: { ...prev.completed, [formId]: true } })),
    [],
  );
  const reset = useCallback(() => setProfile({}), []);

  const value = useMemo(() => ({ profile, ready, patch, markDone, reset }), [profile, ready, patch, markDone, reset]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useClient() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useClient must be used within ClientProvider");
  return ctx;
}
