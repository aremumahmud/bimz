import Link from "next/link";
import PipelineBoard from "@/components/admin/PipelineBoard";
import { getShippingCards } from "@/lib/admin/pipelineData";
import { requireStaff } from "@/lib/requireStaff";

export const dynamic = "force-dynamic";

/* Shipping & delivery as a pipeline: Quality approved → Packed & ready →
   Dispatched → In transit → Out for delivery → Delivered. Every forward move
   emails the client (dispatch asks for the carrier + tracking number), and each
   shipment gets a private tracking page for the client. */
export default async function ShippingPage() {
  await requireStaff();
  const cards = await getShippingCards().catch(() => []);
  const count = (s: string) => cards.filter((c) => c.status === s).length;
  return (
    <div className="adm-page adm-page-wide">
      <header className="adm-head adm-head-row">
        <div>
          <h1>Shipping &amp; delivery</h1>
          <p>Move orders along as they ship. The client is emailed at each step, with a tracking link once it&apos;s dispatched.</p>
        </div>
        <Link href="/admin/orders" className="adm-btn ghost">Orders</Link>
      </header>
      <section className="adm-kpis adm-kpis-4">
        <div className="adm-kpi"><span className="adm-kpi-label">To pack</span><b className="adm-kpi-val">{count("approved")}</b><span className="adm-kpi-sub">quality approved</span></div>
        <div className="adm-kpi"><span className="adm-kpi-label">Ready to dispatch</span><b className="adm-kpi-val">{count("ready_for_dispatch")}</b><span className="adm-kpi-sub">packed</span></div>
        <div className="adm-kpi"><span className="adm-kpi-label">On the way</span><b className="adm-kpi-val">{count("dispatched") + count("in_transit") + count("out_for_delivery")}</b><span className="adm-kpi-sub">dispatched to out for delivery</span></div>
        <div className="adm-kpi"><span className="adm-kpi-label">Delivered</span><b className="adm-kpi-val">{count("delivered")}</b><span className="adm-kpi-sub">last 30 days</span></div>
      </section>
      <PipelineBoard cards={cards} tracks={["shipping"]} />
    </div>
  );
}
