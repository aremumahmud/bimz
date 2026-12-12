// Studio shape + the built-in list (client-safe). The live list is edited in
// Admin → Availability and read from the `studios` table (lib/studios.ts);
// this fallback is used before migration 0012 is applied or if the DB is down.

export type StudioBooking = "online" | "phone" | "hidden";

export type Studio = {
  id: string;
  name: string;
  place: string;
  blurb: string | null;
  phone: string | null;
  booking: StudioBooking;
  timezone: string;
  isPrimary: boolean;
  sort: number;
};

export const FALLBACK_STUDIOS: Studio[] = [
  { id: "frisco", name: "Frisco Studio", place: "Frisco, Texas", blurb: "A private, hands-on fitting in Frisco, Texas", phone: "+1 (832) 359-9658", booking: "online", timezone: "America/Chicago", isPrimary: true, sort: 0 },
  { id: "oakville", name: "Oakville Studio", place: "Oakville, Ontario", blurb: "A private, in-person fitting in Oakville, Ontario", phone: "+1 (437) 328-9860", booking: "phone", timezone: "America/Toronto", isPrimary: false, sort: 1 },
];

/** tel: link for a display phone number. */
export const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, "")}`;

/** The "Where" line for emails and summaries. */
export function whereLine(opts: { virtual: boolean; place?: string | null }): string {
  if (opts.virtual) return "Video call (we'll send the link)";
  return `Our ${opts.place || "Frisco, Texas"} studio (we'll send the exact address before your visit)`;
}
