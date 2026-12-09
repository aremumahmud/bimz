import Link from "next/link";
import { getDashboard } from "@/lib/admin/dashboard";
import { formatPrice } from "@/lib/format";
import RevenueChart from "@/components/admin/RevenueChart";
import AssistantPanel from "@/components/admin/AssistantPanel";
import { getPipelineCards } from "@/lib/admin/pipelineData";
import { TRACKS, columnOf, type TrackKey } from "@/lib/pipeline";
import { requireStaff } from "@/lib/requireStaff";

export const dynamic = "force-dynamic";

function pct(n: number | null) {
  if (n == null) return "—";
  const s = n >= 0 ? "↑" : "↓";
  return `${s} ${Math.abs(n).toFixed(1)}%`;
}

export default async function AdminDashboard() {
  await requireStaff();
  const [d, pipelineCards] = await Promise.all([getDashboard(), getPipelineCards().catch(() => [])]);
  const ip = d.ordersInProgress;

  return (
    <div className="adm-page">
      <header className="adm-head">
        <h1>Dashboard</h1>
        <p>Your operational command center.</p>
      </header>

      {d.approvalsPending > 0 ? (
        <Link href="/admin/approvals" className="adm-approve-banner">
          <b>{d.approvalsPending}</b> {d.approvalsPending === 1 ? "action needs" : "actions need"} your approval — review before anything is sent →
        </Link>
      ) : null}

      {/* KPI cards */}
      <section className="adm-kpis">
        <Link href="/admin/analytics" className="adm-kpi">
          <span className="adm-kpi-label">Revenue This Week</span>
          <b className="adm-kpi-val">{d.revenue.ok ? formatPrice(Math.round(d.revenue.thisWeek), d.revenue.currency) : "—"}</b>
          <span className={`adm-kpi-delta ${!d.revenue.ok ? "down" : d.revenue.deltaPct != null && d.revenue.deltaPct < 0 ? "down" : "up"}`}>
            {d.revenue.ok ? `${pct(d.revenue.deltaPct)} vs last week` : "couldn't reach Shopify"}
          </span>
        </Link>

        <Link href="/admin/orders" className="adm-kpi">
          <span className="adm-kpi-label">Orders in Progress</span>
          <b className="adm-kpi-val">{ip.total}</b>
          <span className="adm-kpi-sub">
            {(ip.byStage["supplier_pending"] ?? 0) + (ip.byStage["supplier_confirmed"] ?? 0)} supplier ·{" "}
            {ip.byStage["quality_check"] ?? 0} quality · {d.readyForDelivery} ready
          </span>
        </Link>

        <Link href="/admin/orders?filter=dispatch" className="adm-kpi">
          <span className="adm-kpi-label">Ready for Delivery</span>
          <b className="adm-kpi-val">{d.readyForDelivery}</b>
          <span className="adm-kpi-sub">awaiting dispatch</span>
        </Link>

        <Link href="/admin/orders?filter=tasks" className={`adm-kpi ${d.followups.overdue > 0 ? "alert" : ""}`}>
          <span className="adm-kpi-label">Follow-ups Due</span>
          <b className="adm-kpi-val">{d.followups.total}</b>
          <span className="adm-kpi-sub">
            {d.followups.overdue} overdue · {d.followups.today} today · {d.followups.upcoming} upcoming
          </span>
        </Link>

        <Link href="/admin/inventory" className={`adm-kpi ${d.lowStock.out > 0 ? "alert" : ""}`}>
          <span className="adm-kpi-label">Low Stock Alerts</span>
          <b className="adm-kpi-val">{d.lowStock.anyTracked ? d.lowStock.low + d.lowStock.out : "—"}</b>
          <span className="adm-kpi-sub">
            {d.lowStock.anyTracked ? `${d.lowStock.low} low · ${d.lowStock.out} out` : "tracking off in Shopify"}
          </span>
        </Link>
      </section>

      {/* Pipeline summary — the board itself lives on /admin/pipeline */}
      <section className="adm-pipe-summary" aria-label="Pipeline">
        {(Object.keys(TRACKS) as TrackKey[]).map((k) => {
          const open = pipelineCards.filter((c) => c.track === k && !columnOf(k, c.status)?.closed);
          const first = TRACKS[k].columns[0];
          const waiting = open.filter((c) => c.status === first.key).length;
          return (
            <Link key={k} href={`/admin/pipeline?track=${k}`} className="adm-kpi">
              <span className="adm-kpi-label">{TRACKS[k].label}</span>
              <b className="adm-kpi-val">{open.length}</b>
              <span className="adm-kpi-sub">{waiting} {first.label.toLowerCase()} · open the pipeline →</span>
            </Link>
          );
        })}
      </section>

      {/* Overview */}
      <section className="adm-grid2">
        <div className="adm-card">
          <h2>Upcoming Consultations</h2>
          {d.consultations.length === 0 ? (
            <p className="adm-empty">No consultations booked.</p>
          ) : (
            <ul className="adm-list">
              {d.consultations.map((c, i) => (
                <li key={i}>
                  <span className="adm-list-main">
                    <b>{c.name}</b>
                    <small>{c.when} · {c.type ?? "—"}{c.medical ? " · Medical" : ""}</small>
                  </span>
                  <span className={`adm-pill ${c.status}`}>{c.status}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="adm-card">
          <h2>Recent Orders</h2>
          {d.recentOrders.length === 0 ? (
            <p className="adm-empty">No orders yet.</p>
          ) : (
            <ul className="adm-list">
              {d.recentOrders.map((o, i) => (
                <li key={i}>
                  <span className="adm-list-main">
                    <b>{o.name}</b>
                    <small>{new Date(o.when).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</small>
                  </span>
                  <span className="adm-list-amt">{formatPrice(Math.round(o.total), o.currency)}</span>
                  <span className="adm-pill">{(o.status || "—").toLowerCase()}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="adm-card">
          <h2>Follow-up Tasks</h2>
          {d.tasks.length === 0 ? (
            <p className="adm-empty">Nothing needs attention. 🎉</p>
          ) : (
            <ul className="adm-list">
              {d.tasks.map((t) => (
                <li key={t.id}>
                  <span className="adm-list-main">
                    <b>{t.title}</b>
                    <small>{t.waiting_on ? `waiting on ${t.waiting_on}` : t.type}</small>
                  </span>
                  <span className={`adm-pill prio-${t.priority}`}>{t.priority}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="adm-card">
          <h2>Revenue Growth <small>last 4 weeks</small></h2>
          <RevenueChart series={d.revenueSeries} currency={d.revenue.currency} />
        </div>
      </section>

      {/* AI Assistant */}
      <AssistantPanel
        greeting={`There are ${d.followups.total} follow-ups, ${ip.total} orders in progress${
          d.lowStock.anyTracked && d.lowStock.low + d.lowStock.out > 0 ? `, and ${d.lowStock.low + d.lowStock.out} stock alerts` : ""
        }.`}
      />
    </div>
  );
}
