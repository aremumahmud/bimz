// Journey stages + order lifecycle states (shared by admin + customer views).

/** The customer-facing simplified journey checklist (spec §25). */
export const CUSTOMER_STAGES = [
  "consultation",
  "specification",
  "payment",
  "production",
  "supplier",
  "quality",
  "dispatch",
  "delivery",
  "aftercare",
] as const;
export type CustomerStage = (typeof CUSTOMER_STAGES)[number];

/** Internal fulfilment status the admin works through (spec §5). */
export const FULFILMENT_STATES = [
  "confirmed",
  "supplier_pending",
  "supplier_confirmed",
  "received",
  "quality_check",
  "approved",
  "ready_for_dispatch",
  "dispatched",
  "in_transit",
  "delivered",
] as const;
export type FulfilmentState = (typeof FULFILMENT_STATES)[number];

/** Map a fulfilment status to the coarse customer stage for the timeline. */
export function customerStageFor(fulfilment: string): CustomerStage {
  switch (fulfilment) {
    case "confirmed":
      return "payment";
    case "paid":
    case "in_production":
      return "production";
    case "supplier_pending":
    case "supplier_confirmed":
    case "received":
      return "supplier";
    case "quality_check":
    case "approved":
      return "quality";
    case "ready_for_dispatch":
    case "dispatched":
      return "dispatch";
    case "in_transit":
      return "delivery";
    case "delivered":
      return "delivery";
    default:
      return "payment";
  }
}

/** Journey event types (the event bus vocabulary — spec §23). */
export type JourneyEventType =
  | "consultation.booked"
  | "consultation.completed"
  | "specification.confirmed"
  | "order.created"
  | "supplier.request.created"
  | "supplier.confirmation.missing"
  | "supplier.confirmed"
  | "product.received"
  | "quality.approved"
  | "quality.rejected"
  | "shipment.dispatched"
  | "shipment.delivered"
  | "aftercare.scheduled"
  | "aftercare.response.received"
  | "maintenance.permission.granted";
