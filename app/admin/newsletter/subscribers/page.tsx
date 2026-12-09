import Link from "next/link";
import { createAdminClient } from "@/lib/supabase/admin";
import Pager from "@/components/admin/Pager";
import SubscriberImport from "@/components/admin/SubscriberImport";
import { requireStaff } from "@/lib/requireStaff";

export const dynamic = "force-dynamic";
const PAGE_SIZE = 30;
const FILTERS = ["all", "subscribed", "unsubscribed"] as const;

export default async function SubscribersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; page?: string }>;
}) {
  await requireStaff();
  const { q: rawQ, status, page: rawPage } = await searchParams;
  const q = rawQ?.trim();
  const page = Math.max(1, Number(rawPage) || 1);
  const db = createAdminClient();

  let query = db
    .from("newsletter_subscribers")
    .select("email, name, source, subscribed, created_at", { count: "exact" })
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (q) query = query.or(`email.ilike.%${q}%,name.ilike.%${q}%`);
  if (status === "subscribed") query = query.eq("subscribed", true);
  else if (status === "unsubscribed") query = query.eq("subscribed", false);

  const { data, count } = await query;
  const rows = data ?? [];
  const totalPages = Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE));

  return (
    <div className="adm-page">
      <div className="adm-tabs"><Link href="/admin/newsletter">← Newsletter</Link></div>
      <header className="adm-head">
        <h1>Subscribers</h1>
        <p>{count ?? 0}{q ? ` matching "${q}"` : ""} · the Bimz Insider list.</p>
      </header>

      <div className="si-wrap"><SubscriberImport /></div>

      <div className="adm-prod-top">
        <form className="adm-search" action="/admin/newsletter/subscribers">
          {status ? <input type="hidden" name="status" value={status} /> : null}
          <input name="q" defaultValue={q} placeholder="Search by email or name…" />
          <button className="adm-btn" type="submit">Search</button>
          {q ? <Link className="adm-btn ghost" href={`/admin/newsletter/subscribers${status ? `?status=${status}` : ""}`}>Clear</Link> : null}
        </form>
      </div>

      <div className="adm-tabs">
        {FILTERS.map((f) => (
          <Link
            key={f}
            href={f === "all" ? `/admin/newsletter/subscribers${q ? `?q=${encodeURIComponent(q)}` : ""}` : `/admin/newsletter/subscribers?status=${f}${q ? `&q=${encodeURIComponent(q)}` : ""}`}
            className={(status ?? "all") === f ? "on" : ""}
          >
            {f}
          </Link>
        ))}
      </div>

      <div className="adm-card">
        {rows.length === 0 ? (
          <p className="adm-empty">No subscribers in this view.</p>
        ) : (
          <table className="adm-table">
            <thead><tr><th>Email</th><th>Name</th><th>Source</th><th>Status</th><th>Joined</th></tr></thead>
            <tbody>
              {rows.map((s) => (
                <tr key={s.email}>
                  <td>{s.email}</td>
                  <td>{s.name || "—"}</td>
                  <td>{s.source}</td>
                  <td><span className={`adm-pill ${s.subscribed ? "" : "prio-attention"}`}>{s.subscribed ? "subscribed" : "unsubscribed"}</span></td>
                  <td>{new Date(s.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <Pager path="/admin/newsletter/subscribers" params={{ q, status }} page={page} totalPages={totalPages} />
    </div>
  );
}
