/* Pre-consultation intake: the fields that are saved for staff, grouped and
   labelled for the admin. Shared by the API (whitelist) and the admin view.
   Insurance plan/member details are NOT here — they belong to the separate
   billing form (/insurance-billing). */

export const INTAKE_GROUPS: { title: string; fields: [key: string, label: string][] }[] = [
  {
    title: "About you",
    fields: [
      ["fullName", "Full name"],
      ["preferredName", "Preferred name"],
      ["email", "Email"],
      ["mobile", "Mobile"],
      ["contactMethod", "Preferred contact"],
      ["voicemailOk", "Voicemail / texts mentioning Bimz"],
      ["cityState", "City & state"],
      ["completedBy", "Completed by"],
      ["helperName", "Helper's name"],
      ["helperRelationship", "Helper's relationship"],
      ["helperContact", "Helper's contact"],
      ["isMinor", "Under 18"],
      ["dob", "Date of birth"],
      ["hearAbout", "Heard about us"],
    ],
  },
  {
    title: "Appointment & comfort",
    fields: [
      ["appointmentType", "Appointment type"],
      ["appointmentWhen", "Appointment time"],
      ["comfort", "Comfort requests"],
      ["comfortNote", "Comfort note"],
    ],
  },
  {
    title: "What they're looking for",
    fields: [
      ["lookingFor", "Looking for"],
      ["hopes", "Hopes for the visit"],
      ["styleLook", "Look"],
      ["styleLength", "Length"],
      ["styleTexture", "Texture"],
      ["styleColour", "Colour"],
      ["stylePriorities", "Priorities"],
      ["wigExperience", "Wig experience"],
      ["wigLiked", "Liked / disliked before"],
      ["wigTypes", "Types worn"],
      ["budget", "Budget"],
      ["budgetDiscuss", "Prefers to discuss budget"],
      ["wearBy", "Needs it by"],
      ["wearByDate", "Date needed"],
    ],
  },
  {
    title: "Hair & scalp (shared by choice)",
    fields: [
      ["hairToday", "Hair today"],
      ["hairCause", "Cause (if shared)"],
      ["treatmentTiming", "Treatment timing"],
      ["treatmentDate", "Treatment date"],
      ["hairElse", "Anything else about hair"],
      ["scalpFeel", "Scalp feels"],
      ["sensitivities", "Sensitivities"],
      ["sensitivityNote", "Sensitivity note"],
      ["avoidAdhesive", "Avoid adhesive"],
      ["avoidArea", "Area to avoid"],
      ["avoidAreaDesc", "Area description"],
    ],
  },
  {
    title: "Fit & payment",
    fields: [
      ["headMeasurement", "Head circumference"],
      ["measureAtVisit", "Measure at visit"],
      ["payment", "Plans to pay with"],
      ["hearPrescription", "Prescription"],
      ["anythingElse", "Anything else"],
    ],
  },
];

export const INTAKE_KEYS = INTAKE_GROUPS.flatMap((g) => g.fields.map(([k]) => k));

export type IntakeAnswers = Record<string, string | string[] | boolean>;

/** Keep only known intake fields, as plain strings / booleans / short string lists. */
export function sanitizeIntake(input: unknown): IntakeAnswers {
  const src = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const out: IntakeAnswers = {};
  const clean = (v: string, max: number) => v.replace(/[\u0000-\u001f]+/g, " ").trim().slice(0, max);
  for (const k of INTAKE_KEYS) {
    const v = src[k];
    if (typeof v === "string" && v.trim()) out[k] = clean(v, 2000);
    else if (typeof v === "boolean") out[k] = v;
    else if (Array.isArray(v)) {
      const list = v.filter((x): x is string => typeof x === "string" && !!x.trim()).slice(0, 30).map((x) => clean(x, 200));
      if (list.length) out[k] = list;
    }
  }
  return out;
}

export function showValue(v: string | string[] | boolean): string {
  if (typeof v === "boolean") return v ? "Yes" : "No";
  return Array.isArray(v) ? v.join(", ") : v;
}
