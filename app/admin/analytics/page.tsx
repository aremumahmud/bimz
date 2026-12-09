import { createAdminClient } from "@/lib/supabase/admin";
import { fetchOrders, summariseRevenue, daysAgoISO } from "@/lib/shopify/analytics";
import { formatPrice } from "@/lib/format";
import AnalyticsCanvas from "@/components/admin/AnalyticsCanvas";
import ChartRender, { type ChartSpec } from "@/components/admin/ChartRender";
import * as A from "@/lib/admin/analytics";
import { requireStaff } from "@/lib/requireStaff";

export const dynamic = "force-dynamic";

type ChartType = "bar" | "line" | "donut" | "table";
async function safe(p: Promise<A.Dataset>): Promise<A.Dataset> {
  try { return await p; } catch (e) { return { labels: [], series: [], note: String(e) }; }
}
function panel(title: string, type: ChartType, avail: ChartType[], ds: A.Dataset) {
  const spec: ChartSpec = { title, type, labels: ds.labels, series: ds.series, unit: ds.unit };
  return { spec, avail, note: ds.note };
}

export default async function AnalyticsPage() {
  await requireStaff();
  // KPI strip (last 30 days)
  let netSales = 0, orders = 0, aov = 0, currency = "CAD", gross = 0;
  try {
    const r = summariseRevenue(await fetchOrders(daysAgoISO(30)));
    netSales = r.netSales; orders = r.orders; aov = r.avgOrderValue; currency = r.currency; gross = r.grossSales;
  } catch { /* zeros */ }
  const db = createAdminClient();
  const { data: journeys } = await db.from("order_journeys").select("costs");
  let directCosts = 0;
  for (const j of journeys ?? []) directCosts += Object.values((j.costs as Record<string, number>) || {}).reduce((n, v) => n + (Number(v) || 0), 0);
  const contribution = netSales - directCosts;

  // Compute all standard-report datasets in parallel.
  const [
    revSeries, revCat, topProd, funnel, quality, consultFunnel, consultConv,
    custStats, custAcq, variantShare, invSummary, invAdj, builderTex, aftercare, tasksStatus, approvals, aiAct,
    reviewRatings, reviewFunnel, shipStatus, shipTime,
  ] = await Promise.all([
    safe(A.revenueSeries(56)), safe(A.revenueBreakdown(30, "category")), safe(A.topProducts(90, "revenue")),
    safe(A.ordersFunnel()), safe(A.fulfilmentQuality()), safe(A.consultationsFunnel()), safe(A.consultationConversion()),
    safe(A.customerStats(90)), safe(A.customerAcquisition()), safe(A.variantOptionShare()), safe(A.inventorySummary()),
    safe(A.inventoryAdjustments()), safe(A.builderSelections("texture")), safe(A.aftercareStats()),
    safe(A.tasksBreakdown("status")), safe(A.approvalsBreakdown()), safe(A.aiActivity()),
    safe(A.reviewsRatings()), safe(A.reviewsFunnel()), safe(A.shipmentStatus()), safe(A.shippingTime()),
  ]);

  const GROUPS: { heading: string; charts: ReturnType<typeof panel>[] }[] = [
    { heading: "1 · Revenue & sales", charts: [
      panel("Net sales over time", "line", ["line", "bar", "table"], revSeries),
      panel("Revenue by category", "donut", ["donut", "bar", "table"], revCat),
    ] },
    { heading: "2 · Fulfilment & orders", charts: [
      panel("Order fulfilment funnel", "bar", ["bar", "table"], funnel),
      panel("Quality outcomes", "donut", ["donut", "bar", "table"], quality),
    ] },
    { heading: "3 · Consultations & conversion", charts: [
      panel("Consultations by status", "bar", ["bar", "table"], consultFunnel),
      panel("Conversion funnel", "bar", ["bar", "table"], consultConv),
    ] },
    { heading: "4 · Customers", charts: [
      panel("One-time vs returning", "donut", ["donut", "bar", "table"], custStats),
      panel("New accounts / week", "line", ["line", "bar", "table"], custAcq),
    ] },
    { heading: "5 · Products & catalog", charts: [
      panel("Top products by revenue", "bar", ["bar", "table"], topProd),
      panel("Variant construction share", "donut", ["donut", "bar", "table"], variantShare),
    ] },
    { heading: "6 · Inventory", charts: [
      panel("Stock health", "donut", ["donut", "bar", "table"], invSummary),
      panel("Recent stock adjustments", "bar", ["bar", "table"], invAdj),
    ] },
    { heading: "7 · Wig builder", charts: [
      panel("Popular builder textures", "donut", ["donut", "bar", "table"], builderTex),
    ] },
    { heading: "8 · Aftercare", charts: [
      panel("Aftercare outcomes", "donut", ["donut", "bar", "table"], aftercare),
    ] },
    { heading: "9 · Operations", charts: [
      panel("Tasks by status", "donut", ["donut", "bar", "table"], tasksStatus),
      panel("Approvals", "donut", ["donut", "bar", "table"], approvals),
    ] },
    { heading: "10 · BIMZ AI activity", charts: [
      panel("Automation events", "bar", ["bar", "table"], aiAct),
    ] },
    { heading: "11 · Reviews", charts: [
      panel("Rating distribution", "bar", ["bar", "table"], reviewRatings),
      panel("Review requests → returned", "bar", ["bar", "table"], reviewFunnel),
    ] },
    { heading: "12 · Shipping", charts: [
      panel("Shipments by status", "donut", ["donut", "bar", "table"], shipStatus),
      panel("Time in transit", "bar", ["bar", "table"], shipTime),
    ] },
  ];

  return (
    <div className="adm-page adm-analytics">
      <header className="adm-head">
        <h1>Analytics</h1>
        <p>Your standard reports across all ten areas. Ask BIMZ AI at the bottom for anything deeper.</p>
      </header>

      <section className="adm-kpis">
        <div className="adm-kpi"><span className="adm-kpi-label">Net sales · 30d</span><b className="adm-kpi-val">{formatPrice(Math.round(netSales), currency)}</b><span className="adm-kpi-sub">gross {formatPrice(Math.round(gross), currency)}</span></div>
        <div className="adm-kpi"><span className="adm-kpi-label">Orders · 30d</span><b className="adm-kpi-val">{orders}</b><span className="adm-kpi-sub">AOV {formatPrice(Math.round(aov), currency)}</span></div>
        <div className="adm-kpi"><span className="adm-kpi-label">Contribution</span><b className="adm-kpi-val">{formatPrice(Math.round(contribution), currency)}</b><span className="adm-kpi-sub">{directCosts > 0 ? "actual costs" : "no costs recorded yet"}</span></div>
      </section>

      {GROUPS.map((g) => (
        <section className="adm-report-group" key={g.heading}>
          <h2 className="adm-report-h">{g.heading}</h2>
          <div className="adm-report-grid">
            {g.charts.map((c, i) => (
              <div className="adm-report-card" key={i}>
                <ChartRender spec={c.spec} availableTypes={c.avail} />
                {c.note && c.spec.labels.length === 0 ? <p className="anc-note">{c.note}</p> : null}
              </div>
            ))}
          </div>
        </section>
      ))}

      <section className="adm-report-group">
        <h2 className="adm-report-h">Further analysis — ask BIMZ AI</h2>
        <AnalyticsCanvas />
      </section>
    </div>
  );
}
