import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { fetchOrders, summariseRevenue, daysAgoISO, type OrderRow } from "@/lib/shopify/analytics";
import { listInventory, summariseStock } from "@/lib/shopify/inventory";
import { customerStageFor } from "@/lib/journey/stages";

// Aggregates every dashboard metric from real sources. Each source is guarded so
// one failure (e.g. Shopify hiccup) doesn't blank the whole dashboard.

export type DashboardData = {
  revenue: { thisWeek: number; prevWeek: number; deltaPct: number | null; currency: string; ok: boolean };
  ordersInProgress: { total: number; byStage: Record<string, number> };
  readyForDelivery: number;
  followups: { overdue: number; today: number; upcoming: number; total: number };
  lowStock: { low: number; out: number; anyTracked: boolean; ok: boolean };
  consultations: { when: string; type: string | null; medical: boolean; name: string; status: string }[];
  recentOrders: { name: string; total: number; currency: string; status: string; when: string }[];
  tasks: { id: string; title: string; type: string | null; priority: string; waiting_on: string | null; due_at: string | null; status: string }[];
  revenueSeries: { label: string; value: number }[];
  approvalsPending: number;
};

async function safe<T>(fn: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await fn();
  } catch {
    return fallback;
  }
}

export async function getDashboard(): Promise<DashboardData> {
  const db = createAdminClient();
  const nowISO = new Date().toISOString();
  const todayEnd = new Date();
  todayEnd.setHours(23, 59, 59, 999);

  // revOk reflects whether Shopify actually answered — so an outage shows an
  // error state, not a silent $0 that looks like a real zero.
  let revOk = true;
  let thisWeekOrders: OrderRow[] = [];
  let prevWeekOrders: OrderRow[] = [];
  try {
    [thisWeekOrders, prevWeekOrders] = await Promise.all([
      fetchOrders(daysAgoISO(7)),
      fetchOrders(daysAgoISO(14), daysAgoISO(7)),
    ]);
  } catch {
    revOk = false;
  }
  const thisWeek = summariseRevenue(thisWeekOrders).netSales;
  const prevWeek = summariseRevenue(prevWeekOrders).netSales;
  const deltaPct = prevWeek > 0 ? ((thisWeek - prevWeek) / prevWeek) * 100 : null;

  // Orders in progress (Supabase journeys)
  const { data: journeys } = await db.from("order_journeys").select("fulfilment_status").neq("fulfilment_status", "delivered");
  const byStage: Record<string, number> = {};
  for (const r of journeys ?? []) byStage[r.fulfilment_status] = (byStage[r.fulfilment_status] ?? 0) + 1;
  const readyForDelivery = (byStage["ready_for_dispatch"] ?? 0) + (byStage["approved"] ?? 0);

  // Follow-up tasks
  const { data: taskRows } = await db
    .from("tasks")
    .select("id, title, type, priority, waiting_on, due_at, status")
    .in("status", ["open", "in_progress", "waiting"])
    .order("due_at", { ascending: true })
    .limit(50);
  let overdue = 0,
    today = 0,
    upcoming = 0;
  for (const t of taskRows ?? []) {
    if (!t.due_at) {
      upcoming++;
      continue;
    }
    if (t.due_at < nowISO) overdue++;
    else if (t.due_at <= todayEnd.toISOString()) today++;
    else upcoming++;
  }

  // Low stock (live Shopify + thresholds)
  const lowStock = await safe(
    async () => {
      const { data: s } = await db.from("settings").select("data").eq("id", 1).maybeSingle();
      const inv = (s?.data as { inventory?: { defaultThreshold?: number; perSku?: Record<string, number> } })?.inventory ?? {};
      const items = await listInventory();
      const sum = summariseStock(items, { defaultThreshold: inv.defaultThreshold ?? 5, perSku: inv.perSku });
      return { low: sum.low.length, out: sum.out.length, anyTracked: sum.anyTracked, ok: true };
    },
    { low: 0, out: 0, anyTracked: false, ok: false },
  );

  // Upcoming consultations
  const { data: bookingRows } = await db
    .from("bookings")
    .select("appointment_type, appointment_when, is_medical, status, details")
    .in("status", ["requested", "confirmed"])
    .order("created_at", { ascending: false })
    .limit(8);
  const consultations = (bookingRows ?? []).map((b) => ({
    when: b.appointment_when ?? "TBC",
    type: b.appointment_type,
    medical: b.is_medical,
    name: ((b.details as { fullName?: string })?.fullName) ?? "Customer",
    status: b.status,
  }));

  // Recent orders (from Shopify last 30 days)
  const recent = await safe(() => fetchOrders(daysAgoISO(30)), [] as OrderRow[]);
  const recentOrders = recent
    .slice(-6)
    .reverse()
    .map((o) => ({ name: o.name, total: o.subtotal, currency: o.currency, status: o.fulfillmentStatus ?? "—", when: o.createdAt }));

  // Revenue series (last 4 weeks, net sales)
  const revenueSeries: { label: string; value: number }[] = [];
  for (let w = 3; w >= 0; w--) {
    const orders = await safe(() => fetchOrders(daysAgoISO((w + 1) * 7), daysAgoISO(w * 7)), [] as OrderRow[]);
    revenueSeries.push({ label: `Wk ${4 - w}`, value: summariseRevenue(orders).netSales });
  }

  const { count: approvalsPending } = await db
    .from("approvals")
    .select("id", { count: "exact", head: true })
    .eq("status", "pending");

  void customerStageFor; // stage mapping reused elsewhere

  return {
    approvalsPending: approvalsPending ?? 0,
    revenue: { thisWeek, prevWeek, deltaPct, currency: thisWeekOrders[0]?.currency ?? "CAD", ok: revOk },
    ordersInProgress: { total: journeys?.length ?? 0, byStage },
    readyForDelivery,
    followups: { overdue, today, upcoming, total: taskRows?.length ?? 0 },
    lowStock,
    consultations,
    recentOrders,
    tasks: (taskRows ?? []).slice(0, 8),
    revenueSeries,
  };
}
