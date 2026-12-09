/* Admin pipeline: three tracks of cards that staff move through statuses.
   Shared by the board (client) and the move API (server). `email: true`
   means moving a card INTO that column can notify the client. */

export type TrackKey = "consultation" | "aftercare" | "build" | "shipping";

export type Column = { key: string; label: string; email: boolean; closed?: boolean };

export const TRACKS: Record<TrackKey, { label: string; columns: Column[] }> = {
  consultation: {
    label: "Consultations",
    columns: [
      { key: "requested", label: "Requested", email: false },
      { key: "confirmed", label: "Confirmed", email: true },
      { key: "completed", label: "Completed", email: true },
      { key: "no_show", label: "No-show", email: true, closed: true },
      { key: "cancelled", label: "Cancelled", email: true, closed: true },
    ],
  },
  aftercare: {
    label: "Aftercare visits",
    columns: [
      { key: "requested", label: "Requested", email: false },
      { key: "confirmed", label: "Confirmed", email: true },
      { key: "completed", label: "Completed", email: true },
      { key: "cancelled", label: "Cancelled", email: true, closed: true },
    ],
  },
  build: {
    label: "Custom builds",
    columns: [
      { key: "new", label: "Received", email: false },
      { key: "reviewing", label: "In review", email: true },
      { key: "quote_sent", label: "Quote sent", email: true },
      { key: "accepted", label: "Accepted", email: true },
      { key: "invoiced", label: "Invoiced", email: false },
      { key: "paid", label: "Paid", email: true },
      { key: "in_production", label: "In production", email: true },
      { key: "produced", label: "Made → shipping", email: true },
      { key: "declined", label: "Not going ahead", email: true, closed: true },
    ],
  },
  shipping: {
    label: "Shipping",
    columns: [
      { key: "approved", label: "Ready to pack", email: true },
      { key: "ready_for_dispatch", label: "Packed & ready", email: true },
      { key: "dispatched", label: "Dispatched", email: true },
      { key: "in_transit", label: "In transit", email: true },
      { key: "out_for_delivery", label: "Out for delivery", email: true },
      { key: "delivered", label: "Delivered", email: true },
    ],
  },
};

/** Position of a status in its track (for "forward" vs "back" moves). */
export const stageIndex = (track: TrackKey, status: string) => TRACKS[track].columns.findIndex((c) => c.key === status);

export const columnOf = (track: TrackKey, status: string) => TRACKS[track].columns.find((c) => c.key === status);

export type PipelineCard = {
  id: string;
  track: TrackKey;
  status: string;
  name: string;
  email: string | null;
  title: string; // when (bookings) or design summary (builds)
  sub: string; // type / reference
  href: string; // staff detail page
  medical?: boolean;
  createdAt: string;
  /** shipping: the client's private tracking page */
  trackUrl?: string | null;
};
