import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { fetchOrders, summariseRevenue, orderSegment, daysAgoISO, type OrderRow } from "@/lib/shopify/analytics";
import { listInventory, summariseStock } from "@/lib/shopify/inventory";

// Uniform dataset shape so the AI analyst can turn any result into a chart/table.
export type Dataset = {
  labels: string[];
  series: { name: string; values: number[] }[];
  unit?: string; // e.g. "$", "orders", "days"
  note?: string; // data-source / caveat; surfaced to the user, never invented
};

const empty = (note: string): Dataset => ({ labels: [], series: [], note });

function weekBuckets(orders: OrderRow[], weeks: number): Dataset {
  const labels: string[] = [];
  const values: number[] = [];
  for (let w = weeks - 1; w >= 0; w--) {
    const start = Date.parse(daysAgoISO((w + 1) * 7));
    const end = Date.parse(daysAgoISO(w * 7));
    const net = orders
      .filter((o) => {
        const t = Date.parse(o.createdAt);
        return t >= start && t < end;
      })
      .reduce((n, o) => n + o.subtotal - o.refunded, 0);
    labels.push(`Wk ${weeks - w}`);
    values.push(Math.round(net));
  }
  return { labels, series: [{ name: "Net sales", values }], unit: "$", note: `${orders.length} orders` };
}

// ── 1. Revenue ──────────────────────────────────────────────────────────
export async function revenueSeries(days = 28): Promise<Dataset> {
  try {
    const orders = await fetchOrders(daysAgoISO(days));
    return weekBuckets(orders, Math.max(4, Math.round(days / 7)));
  } catch (e) {
    return empty(`Couldn't load orders: ${e}`);
  }
}

export async function revenueBreakdown(days = 30, by: "category" | "productType" | "priceSource" = "category"): Promise<Dataset> {
  try {
    const orders = await fetchOrders(daysAgoISO(days));
    if (by === "priceSource") {
      const db = createAdminClient();
      const { data } = await db.from("order_journeys").select("price_source, final_price");
      const buckets: Record<string, number> = {};
      for (const j of data ?? []) buckets[j.price_source ?? "unknown"] = (buckets[j.price_source ?? "unknown"] ?? 0) + (Number(j.final_price) || 0);
      const labels = Object.keys(buckets);
      return { labels, series: [{ name: "Revenue", values: labels.map((l) => Math.round(buckets[l])) }], unit: "$", note: `${data?.length ?? 0} journeys` };
    }
    const buckets: Record<string, number> = {};
    for (const o of orders) {
      const net = o.subtotal - o.refunded;
      if (by === "category") {
        const seg = orderSegment(o);
        buckets[seg] = (buckets[seg] ?? 0) + net;
      } else {
        for (const li of o.lineItems) {
          const key = li.productType || "other";
          buckets[key] = (buckets[key] ?? 0) + li.total;
        }
      }
    }
    const labels = Object.keys(buckets);
    return { labels, series: [{ name: "Net sales", values: labels.map((l) => Math.round(buckets[l])) }], unit: "$", note: `${orders.length} orders` };
  } catch (e) {
    return empty(`Couldn't load orders: ${e}`);
  }
}

export async function revenueSummary(days = 30): Promise<Dataset> {
  const orders = await fetchOrders(daysAgoISO(days)).catch(() => [] as OrderRow[]);
  const r = summariseRevenue(orders);
  return {
    labels: ["Gross", "Discounts", "Refunds", "Net"],
    series: [{ name: "Amount", values: [r.grossSales, r.discounts, r.refunds, r.netSales].map((n) => Math.round(n)) }],
    unit: "$",
    note: `${r.orders} orders · AOV $${Math.round(r.avgOrderValue)}`,
  };
}

export async function topProducts(days = 90, metric: "revenue" | "units" = "revenue", limit = 8): Promise<Dataset> {
  try {
    const orders = await fetchOrders(daysAgoISO(days));
    const buckets: Record<string, number> = {};
    for (const o of orders) for (const li of o.lineItems) buckets[li.title] = (buckets[li.title] ?? 0) + (metric === "revenue" ? li.total : li.quantity);
    const sorted = Object.entries(buckets).sort((a, b) => b[1] - a[1]).slice(0, limit);
    return { labels: sorted.map((s) => s[0]), series: [{ name: metric === "revenue" ? "Revenue" : "Units", values: sorted.map((s) => Math.round(s[1])) }], unit: metric === "revenue" ? "$" : "units", note: `${orders.length} orders` };
  } catch (e) {
    return empty(`Couldn't load orders: ${e}`);
  }
}

// ── 2. Fulfilment / orders ──────────────────────────────────────────────
export async function ordersFunnel(): Promise<Dataset> {
  const db = createAdminClient();
  const { data } = await db.from("order_journeys").select("fulfilment_status");
  const order = ["confirmed", "supplier_pending", "supplier_confirmed", "received", "quality_check", "approved", "ready_for_dispatch", "dispatched", "in_transit", "delivered"];
  const counts: Record<string, number> = {};
  for (const r of data ?? []) counts[r.fulfilment_status] = (counts[r.fulfilment_status] ?? 0) + 1;
  const labels = order.filter((s) => counts[s]);
  return { labels: labels.map((l) => l.replace(/_/g, " ")), series: [{ name: "Orders", values: labels.map((l) => counts[l]) }], unit: "orders", note: `${data?.length ?? 0} journeys` };
}

export async function fulfilmentQuality(): Promise<Dataset> {
  const db = createAdminClient();
  const { data } = await db.from("quality_checks").select("decision");
  const counts: Record<string, number> = { approved: 0, rework_required: 0, rejected: 0 };
  for (const r of data ?? []) if (r.decision) counts[r.decision] = (counts[r.decision] ?? 0) + 1;
  const labels = Object.keys(counts);
  return { labels, series: [{ name: "Checks", values: labels.map((l) => counts[l]) }], unit: "checks", note: `${data?.length ?? 0} quality checks` };
}

export async function cycleTimes(): Promise<Dataset> {
  const db = createAdminClient();
  const { data } = await db.from("order_journeys").select("created_at, delivered_at").not("delivered_at", "is", null);
  const days = (data ?? []).map((j) => (Date.parse(j.delivered_at!) - Date.parse(j.created_at)) / 86400000);
  const avg = days.length ? days.reduce((a, b) => a + b, 0) / days.length : 0;
  return { labels: ["Avg order → delivery"], series: [{ name: "Days", values: [Math.round(avg * 10) / 10] }], unit: "days", note: `${days.length} delivered orders` };
}

// ── 3. Consultations ────────────────────────────────────────────────────
export async function consultationsFunnel(): Promise<Dataset> {
  const db = createAdminClient();
  const { data } = await db.from("bookings").select("status");
  const order = ["requested", "confirmed", "completed", "cancelled", "no_show"];
  const counts: Record<string, number> = {};
  for (const r of data ?? []) counts[r.status] = (counts[r.status] ?? 0) + 1;
  return { labels: order.filter((s) => counts[s]).map((l) => l.replace("_", " ")), series: [{ name: "Consultations", values: order.filter((s) => counts[s]).map((l) => counts[l]) }], unit: "consultations", note: `${data?.length ?? 0} total` };
}

export async function consultationConversion(): Promise<Dataset> {
  const db = createAdminClient();
  const [{ count: consults }, { count: specs }, { count: journeys }] = await Promise.all([
    db.from("bookings").select("id", { count: "exact", head: true }),
    db.from("specifications").select("id", { count: "exact", head: true }).eq("status", "confirmed"),
    db.from("order_journeys").select("id", { count: "exact", head: true }),
  ]);
  return { labels: ["Consultations", "Specs confirmed", "Orders"], series: [{ name: "Count", values: [consults ?? 0, specs ?? 0, journeys ?? 0] }], unit: "count", note: "conversion funnel" };
}

// ── 4. Customers ────────────────────────────────────────────────────────
export async function customerStats(days = 90): Promise<Dataset> {
  try {
    const orders = await fetchOrders(daysAgoISO(days));
    const byCustomer: Record<string, number> = {};
    for (const o of orders) if (o.customerId) byCustomer[o.customerId] = (byCustomer[o.customerId] ?? 0) + 1;
    const returning = Object.values(byCustomer).filter((n) => n > 1).length;
    const oneTime = Object.values(byCustomer).filter((n) => n === 1).length;
    return { labels: ["One-time", "Returning"], series: [{ name: "Customers", values: [oneTime, returning] }], unit: "customers", note: `${orders.length} orders` };
  } catch (e) {
    return empty(`Couldn't load orders: ${e}`);
  }
}

export async function customerAcquisition(weeks = 8): Promise<Dataset> {
  const db = createAdminClient();
  const { data } = await db.from("profiles").select("created_at");
  const labels: string[] = [];
  const values: number[] = [];
  for (let w = weeks - 1; w >= 0; w--) {
    const start = Date.parse(daysAgoISO((w + 1) * 7));
    const end = Date.parse(daysAgoISO(w * 7));
    values.push((data ?? []).filter((p) => { const t = Date.parse(p.created_at); return t >= start && t < end; }).length);
    labels.push(`Wk ${weeks - w}`);
  }
  return { labels, series: [{ name: "New accounts", values }], unit: "accounts", note: `${data?.length ?? 0} total accounts` };
}

// ── 5. Products ─────────────────────────────────────────────────────────
export async function variantOptionShare(): Promise<Dataset> {
  const items = await listInventory().catch(() => []);
  const counts: Record<string, number> = {};
  for (const i of items) {
    const v = i.variant || "Default";
    const type = v.includes("Hand sewn") ? "Hand sewn" : v.includes("Machine sewn") ? "Machine sewn" : v.includes("ventilated") ? "Fully ventilated" : "Other/Default";
    counts[type] = (counts[type] ?? 0) + 1;
  }
  const labels = Object.keys(counts);
  return { labels, series: [{ name: "Variants", values: labels.map((l) => counts[l]) }], unit: "variants", note: `${items.length} variants` };
}

// ── 6. Inventory ────────────────────────────────────────────────────────
export async function inventorySummary(): Promise<Dataset> {
  const db = createAdminClient();
  const { data: s } = await db.from("settings").select("data").eq("id", 1).maybeSingle();
  const inv = (s?.data as { inventory?: { defaultThreshold?: number; perSku?: Record<string, number> } })?.inventory ?? {};
  const items = await listInventory().catch(() => []);
  const sum = summariseStock(items, { defaultThreshold: inv.defaultThreshold ?? 5, perSku: inv.perSku });
  if (!sum.anyTracked) return empty("Inventory tracking is off on Shopify products.");
  const healthy = sum.tracked - sum.low.length - sum.out.length;
  return { labels: ["Healthy", "Low", "Out"], series: [{ name: "Variants", values: [healthy, sum.low.length, sum.out.length] }], unit: "variants", note: `${sum.tracked} tracked variants` };
}

export async function inventoryAdjustments(limit = 10): Promise<Dataset> {
  const db = createAdminClient();
  const { data } = await db.from("events").select("payload, created_at").eq("type", "inventory.adjusted").order("created_at", { ascending: false }).limit(limit);
  const labels = (data ?? []).map((e) => (e.payload as { product?: string }).product ?? "?");
  const values = (data ?? []).map((e) => Number((e.payload as { delta?: number }).delta) || 0);
  return { labels, series: [{ name: "Δ stock", values }], unit: "units", note: `${data?.length ?? 0} recent adjustments` };
}

// ── 7. Wig builder ──────────────────────────────────────────────────────
export async function builderSelections(field: "texture" | "colour" | "length" = "texture"): Promise<Dataset> {
  const db = createAdminClient();
  const { data } = await db.from("custom_builds").select("selections");
  const counts: Record<string, number> = {};
  for (const b of data ?? []) {
    const val = (b.selections as Record<string, unknown>)?.[field === "length" ? "lengthInches" : field];
    const key = val == null ? "unset" : String(val);
    counts[key] = (counts[key] ?? 0) + 1;
  }
  const labels = Object.keys(counts);
  return { labels, series: [{ name: "Builds", values: labels.map((l) => counts[l]) }], unit: "builds", note: `${data?.length ?? 0} saved builds` };
}

// ── 8. Aftercare ────────────────────────────────────────────────────────
export async function aftercareStats(): Promise<Dataset> {
  const db = createAdminClient();
  const { data } = await db.from("aftercare").select("status, classification");
  const counts: Record<string, number> = {};
  for (const a of data ?? []) {
    const key = a.classification || a.status || "scheduled";
    counts[key] = (counts[key] ?? 0) + 1;
  }
  const labels = Object.keys(counts);
  return { labels, series: [{ name: "Check-ins", values: labels.map((l) => counts[l]) }], unit: "check-ins", note: `${data?.length ?? 0} aftercare records` };
}

// ── 9. Operations (tasks + approvals) ───────────────────────────────────
export async function tasksBreakdown(by: "status" | "waiting_on" | "priority" = "status"): Promise<Dataset> {
  const db = createAdminClient();
  const { data } = await db.from("tasks").select("status, waiting_on, priority");
  const counts: Record<string, number> = {};
  for (const t of data ?? []) {
    const key = (t as Record<string, string | null>)[by] || "none";
    counts[key] = (counts[key] ?? 0) + 1;
  }
  const labels = Object.keys(counts);
  return { labels, series: [{ name: "Tasks", values: labels.map((l) => counts[l]) }], unit: "tasks", note: `${data?.length ?? 0} tasks` };
}

export async function approvalsBreakdown(): Promise<Dataset> {
  const db = createAdminClient();
  const { data } = await db.from("approvals").select("status");
  const counts: Record<string, number> = { pending: 0, approved: 0, rejected: 0 };
  for (const a of data ?? []) counts[a.status] = (counts[a.status] ?? 0) + 1;
  const labels = Object.keys(counts);
  return { labels, series: [{ name: "Approvals", values: labels.map((l) => counts[l]) }], unit: "approvals", note: `${data?.length ?? 0} total` };
}

// ── 11. Reviews ─────────────────────────────────────────────────────────
export async function reviewsRatings(): Promise<Dataset> {
  const db = createAdminClient();
  const { data } = await db.from("reviews").select("rating, status").in("status", ["submitted", "published"]);
  const counts = [0, 0, 0, 0, 0]; // 1..5
  let sum = 0, n = 0;
  for (const r of data ?? []) {
    const v = Number(r.rating) || 0;
    if (v >= 1 && v <= 5) { counts[v - 1]++; sum += v; n++; }
  }
  const avg = n ? Math.round((sum / n) * 10) / 10 : 0;
  return {
    labels: ["1★", "2★", "3★", "4★", "5★"],
    series: [{ name: "Reviews", values: counts }],
    unit: "reviews",
    note: n ? `${n} reviews · avg ${avg}★` : "No reviews submitted yet",
  };
}

export async function reviewsFunnel(): Promise<Dataset> {
  const db = createAdminClient();
  const { data } = await db.from("reviews").select("status");
  const order = ["requested", "submitted", "published"];
  const counts: Record<string, number> = {};
  for (const r of data ?? []) counts[r.status] = (counts[r.status] ?? 0) + 1;
  return {
    labels: order.filter((s) => counts[s]),
    series: [{ name: "Reviews", values: order.filter((s) => counts[s]).map((l) => counts[l]) }],
    unit: "reviews",
    note: `${data?.length ?? 0} review requests · ${counts.submitted ?? 0} returned`,
  };
}

// ── 12. Shipping ────────────────────────────────────────────────────────
export async function shipmentStatus(): Promise<Dataset> {
  const db = createAdminClient();
  const { data } = await db.from("shipments").select("delivery_status");
  const order = ["in_transit", "delivered"];
  const counts: Record<string, number> = {};
  for (const s of data ?? []) counts[s.delivery_status ?? "unknown"] = (counts[s.delivery_status ?? "unknown"] ?? 0) + 1;
  const labels = [...order.filter((s) => counts[s]), ...Object.keys(counts).filter((k) => !order.includes(k))];
  return {
    labels: labels.map((l) => l.replace(/_/g, " ")),
    series: [{ name: "Shipments", values: labels.map((l) => counts[l]) }],
    unit: "shipments",
    note: `${data?.length ?? 0} shipments`,
  };
}

export async function shippingTime(): Promise<Dataset> {
  const db = createAdminClient();
  const { data } = await db.from("shipments").select("shipping_date, delivered_at").not("delivered_at", "is", null).not("shipping_date", "is", null);
  const days = (data ?? []).map((s) => (Date.parse(s.delivered_at!) - Date.parse(s.shipping_date!)) / 86400000).filter((d) => d >= 0);
  const avg = days.length ? days.reduce((a, b) => a + b, 0) / days.length : 0;
  const fastest = days.length ? Math.min(...days) : 0;
  const slowest = days.length ? Math.max(...days) : 0;
  return {
    labels: ["Fastest", "Average", "Slowest"],
    series: [{ name: "Days in transit", values: [fastest, avg, slowest].map((d) => Math.round(d * 10) / 10) }],
    unit: "days",
    note: `${days.length} delivered shipments`,
  };
}

// ── 10. BIMZ AI activity ────────────────────────────────────────────────
export async function aiActivity(): Promise<Dataset> {
  const db = createAdminClient();
  const { data } = await db.from("events").select("type").in("type", ["inventory.adjusted", "consultation.booked", "shipment.delivered", "supplier.confirmation.missing"]);
  const counts: Record<string, number> = {};
  for (const e of data ?? []) counts[e.type] = (counts[e.type] ?? 0) + 1;
  const labels = Object.keys(counts);
  return { labels: labels.map((l) => l.replace(/[._]/g, " ")), series: [{ name: "Events", values: labels.map((l) => counts[l]) }], unit: "events", note: `${data?.length ?? 0} events` };
}
