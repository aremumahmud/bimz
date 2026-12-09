/* My Bimz focus: which view a client sees first — "medical" (hair-loss care)
   or "fashion" (personal style). The client can always switch; their explicit
   choice is saved to their profile and wins. Otherwise we infer it from what
   they've already done, most-specific signal first. Never shown publicly. */

export type Focus = "medical" | "fashion";
export type FocusSource = "chosen" | "booking" | "intake" | "build" | "payment" | "default";

type Signals = {
  chosen?: Focus | null;
  bookings?: { is_medical?: boolean | null }[];
  lookingFor?: string | null;
  builds?: { selections?: Record<string, unknown> | null }[];
  payment?: string[] | null;
};

export function inferFocus(s: Signals): { focus: Focus; source: FocusSource } {
  if (s.chosen === "medical" || s.chosen === "fashion") return { focus: s.chosen, source: "chosen" };

  // Latest booking (bookings arrive newest first).
  const b = s.bookings?.find((x) => typeof x.is_medical === "boolean");
  if (b) return { focus: b.is_medical ? "medical" : "fashion", source: "booking" };

  // Intake: "Which best describes what you're looking for?"
  const lf = (s.lookingFor || "").toLowerCase();
  if (/medical|hair-loss|hair loss/.test(lf)) return { focus: "medical", source: "intake" };
  if (/fashion|style|everyday/.test(lf)) return { focus: "fashion", source: "intake" };

  // Latest custom build's category.
  const cat = s.builds?.map((x) => x.selections?.category).find((c) => c === "medical" || c === "fashion");
  if (cat === "medical" || cat === "fashion") return { focus: cat, source: "build" };

  // Paying with insurance or Medicaid is a strong hair-loss signal.
  if (s.payment?.some((p) => /insurance|medicaid/i.test(p))) return { focus: "medical", source: "payment" };

  return { focus: "fashion", source: "default" };
}

export const FOCUS_LABEL: Record<Focus, string> = { medical: "Hair-loss care", fashion: "Personal style" };
