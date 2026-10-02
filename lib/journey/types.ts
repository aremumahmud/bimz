// Row types for the journey layer (mirror the 0002 schema).

export type Configuration = {
  id: string;
  user_id: string | null;
  journey_type: string | null;
  size: string | null;
  texture: string | null;
  colour: string | null;
  length: string | null;
  notes: string | null;
  source: string | null;
  build_id: string | null;
  created_at: string;
};

export type Specification = {
  id: string;
  user_id: string | null;
  consultation_id: string | null;
  size: string | null;
  texture: string | null;
  colour: string | null;
  length: string | null;
  density: string | null;
  construction: string | null;
  cap: string | null;
  special: string | null;
  status: "draft" | "confirmed" | "changed" | "cancelled";
  created_by: string | null;
  confirmed_at: string | null;
  created_at: string;
};

export type OrderJourney = {
  id: string;
  user_id: string | null;
  shopify_order_id: string | null;
  shopify_order_name: string | null;
  shopify_draft_order_id: string | null;
  configuration_id: string | null;
  consultation_id: string | null;
  specification_id: string | null;
  final_price: number | null;
  price_source: string | null;
  stage: string;
  fulfilment_status: string;
  costs: Record<string, number | null>;
  delivered_at: string | null;
  created_at: string;
  updated_at: string;
};

export type Supplier = { id: string; name: string; email: string | null; notes: string | null; created_at: string };

export type SupplierTask = {
  id: string;
  order_journey_id: string | null;
  supplier_id: string | null;
  type: string | null;
  status: "pending_supplier" | "contacted" | "confirmed" | "received" | "rejected";
  due_at: string | null;
  evidence: Record<string, unknown>;
  draft: Record<string, unknown> | null;
  sent_at: string | null;
  response: Record<string, unknown> | null;
  created_at: string;
};

export type QualityCheck = {
  id: string;
  order_journey_id: string | null;
  checklist: Record<string, unknown>;
  decision: "approved" | "rework_required" | "rejected" | null;
  checked_by: string | null;
  notes: string | null;
  created_at: string;
};

export type Shipment = {
  id: string;
  order_journey_id: string | null;
  user_id: string | null;
  carrier: string | null;
  tracking_number: string | null;
  shipping_date: string | null;
  estimated_delivery: string | null;
  delivery_status: string | null;
  delivered_at: string | null;
  created_at: string;
};

export type Aftercare = {
  id: string;
  order_journey_id: string | null;
  user_id: string | null;
  type: "check_in" | "maintenance";
  scheduled_for: string | null;
  sent_at: string | null;
  response: string | null;
  classification: string | null;
  status: string;
  created_at: string;
};

export type Task = {
  id: string;
  order_journey_id: string | null;
  user_id: string | null;
  type: string | null;
  title: string | null;
  status: "open" | "in_progress" | "waiting" | "done" | "failed" | "cancelled";
  waiting_on: "supplier" | "customer" | "staff" | null;
  priority: "critical" | "attention" | "normal";
  assignee: string | null;
  due_at: string | null;
  payload: Record<string, unknown>;
  created_at: string;
};

export type Approval = {
  id: string;
  type: "supplier_message" | "spec_change" | "quality" | "exception" | "business";
  order_journey_id: string | null;
  status: "pending" | "approved" | "rejected";
  payload: Record<string, unknown>;
  decided_by: string | null;
  decided_at: string | null;
  created_at: string;
};

export type JourneyEvent = {
  id: string;
  type: string;
  user_id: string | null;
  order_journey_id: string | null;
  payload: Record<string, unknown>;
  created_at: string;
};
