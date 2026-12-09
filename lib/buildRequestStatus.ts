/* Custom-wig estimate requests (form_submissions, type "builder_request"):
   the stages staff move a request through, and the wig-name decision.
   Shared by the admin (to update) and My Bimz (to show the client). */

export const REQUEST_STAGES = [
  { key: "new", label: "Received", client: "We've received your design." },
  { key: "reviewing", label: "In review", client: "Bimpe is reviewing your design." },
  { key: "quote_sent", label: "Quote sent", client: "Your quote is ready — view it and let us know." },
  { key: "accepted", label: "Accepted", client: "You've accepted your quote. We'll send a secure invoice to confirm your order." },
  { key: "invoiced", label: "Invoiced", client: "Your secure invoice has been sent — your piece goes into production once it's paid." },
  { key: "paid", label: "Paid", client: "Payment received — thank you. Your piece is in the production queue." },
  { key: "in_production", label: "In production", client: "Your piece is being made by hand to your design." },
  { key: "produced", label: "Made", client: "Your piece is finished and being prepared to ship." },
] as const;
export const CLOSED_STAGES = [
  { key: "declined", label: "Not going ahead", client: "This request is closed. You're always welcome to design another." },
] as const;

export type RequestStage = (typeof REQUEST_STAGES)[number]["key"] | (typeof CLOSED_STAGES)[number]["key"];
export const ALL_STAGES: readonly RequestStage[] = [...REQUEST_STAGES.map((s) => s.key), ...CLOSED_STAGES.map((s) => s.key)];

export type NameStatus = "pending_approval" | "approved" | "changed";
export const NAME_STATUSES: readonly NameStatus[] = ["pending_approval", "approved", "changed"];

export const stageInfo = (k: string) => [...REQUEST_STAGES, ...CLOSED_STAGES].find((s) => s.key === k) ?? REQUEST_STAGES[0];

/** What the client sees about their proposed wig name. */
export function nameLine(proposed?: string | null, status?: string | null, approved?: string | null): string | null {
  if (!proposed) return null;
  if (status === "approved") return `“${proposed}” — approved by Bimpe`;
  if (status === "changed") return approved ? `Bimpe suggested “${approved}” (you proposed “${proposed}”)` : `“${proposed}” — Bimpe will suggest a name`;
  return `“${proposed}” — awaiting Bimpe's approval`;
}
