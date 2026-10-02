import Link from "next/link";
import { createAdminClient } from "@/lib/supabase/admin";
import Pager from "@/components/admin/Pager";

export const dynamic = "force-dynamic";
const PAGE_SIZE = 25;
const STATUSES = ["all", "requested", "confirmed", "completed", "cancelled", "no_show"] as const;

export default async function ConsultationsPage({ searchParams }: { searchParams: Promise<{ status?: string; page?: string }> }) {
  const db = createAdminClient();
  const { status, page: rawPage } = await searchParams;
  const page = Math.max(1, Number(rawPage) || 1);

  let q = db
    .from("bookings")
    .select("id, appointment_type, appointment_when, is_medical, is_custom, status, details, brief, created_at", { count: "exact" })
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (status && status !== "all") q = q.eq("status", status);
  const { data, count } = await q;
  const rows = data ?? [];
  const totalPages = Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE));

  return (
    <div className="adm-page">
      <header className="adm-head">
        <h1>Consultations</h1>
        <p>{count ?? 0} total · manage the consultation lifecycle.</p>
      </header>

      <div className="adm-tabs">
        {STATUSES.map((s) => (
          <Link key={s} href={s === "all" ? "/admin/consultations" : `/admin/consultations?status=${s}`} className={(status ?? "all") === s ? "on" : ""}>
            {s.replace("_", " ")}
          </Link>
        ))}
      </div>

      <div className="adm-card">
        {rows.length === 0 ? (
          <p className="adm-empty">No consultations in this view.</p>
        ) : (
          <table className="adm-table">
            <thead>
              <tr><th>Customer</th><th>When</th><th>Type</th><th>Journey</th><th>Status</th><th>Brief</th></tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td><Link href={`/admin/consultations/${r.id}`} className="adm-link">{(r.details as { fullName?: string })?.fullName ?? "Customer"}</Link></td>
                  <td>{r.appointment_when ?? "TBC"}</td>
                  <td>{r.appointment_type ?? "—"}</td>
                  <td>{r.is_custom ? "Custom build" : r.is_medical ? "Medical" : "Fashion"}</td>
                  <td><span className="adm-pill">{r.status.replace("_", " ")}</span></td>
                  <td>{r.brief ? "✓ ready" : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <Pager path="/admin/consultations" params={{ status }} page={page} totalPages={totalPages} />
    </div>
  );
}
