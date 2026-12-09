import Link from "next/link";
import { createAdminClient } from "@/lib/supabase/admin";
import { subscriberStats } from "@/lib/newsletter";
import { emailConfigured } from "@/lib/email/resend";
import NewsletterComposer from "@/components/admin/NewsletterComposer";
import { requireStaff } from "@/lib/requireStaff";

export const dynamic = "force-dynamic";

export default async function NewsletterPage() {
  await requireStaff();
  const stats = await subscriberStats();
  const emailReady = emailConfigured();
  const db = createAdminClient();
  const [{ data: recent }, { data: campaigns }] = await Promise.all([
    db.from("newsletter_subscribers").select("email, name, source, subscribed, created_at").order("created_at", { ascending: false }).limit(10),
    db.from("newsletter_campaigns").select("subject, audience_count, sent_count, status, sent_at").order("created_at", { ascending: false }).limit(10),
  ]);

  return (
    <div className="adm-page">
      <header className="adm-head">
        <h1>Newsletter</h1>
        <p>Grow the Bimz Insider list and send campaigns — drafted with AI, approved by you.</p>
      </header>

      <section className="adm-kpis">
        <Link href="/admin/newsletter/subscribers" className="adm-kpi"><span className="adm-kpi-label">Subscribers</span><b className="adm-kpi-val">{stats.subscribed}</b><span className="adm-kpi-sub">{stats.total} total · view &amp; search all →</span></Link>
        <div className="adm-kpi"><span className="adm-kpi-label">Campaigns sent</span><b className="adm-kpi-val">{(campaigns ?? []).filter((c) => c.status === "sent").length}</b><span className="adm-kpi-sub">last 10 shown below</span></div>
        <div className={`adm-kpi ${emailReady ? "" : "alert"}`}><span className="adm-kpi-label">Email delivery</span><b className="adm-kpi-val" style={{ fontSize: 18 }}>{emailReady ? "Ready" : "Not set"}</b><span className="adm-kpi-sub">{emailReady ? "Resend configured" : "set RESEND_API_KEY"}</span></div>
      </section>

      <NewsletterComposer audience={stats.subscribed} emailReady={emailReady} />

      <div className="adm-grid2">
        <div className="adm-card">
          <h2>Recent subscribers <Link href="/admin/newsletter/subscribers" className="adm-link" style={{ fontSize: 13, fontWeight: 400 }}>View all →</Link></h2>
          {(recent ?? []).length === 0 ? (
            <p className="adm-empty">No subscribers yet.</p>
          ) : (
            <table className="adm-table">
              <thead><tr><th>Email</th><th>Name</th><th>Source</th><th>Status</th></tr></thead>
              <tbody>
                {(recent ?? []).map((s) => (
                  <tr key={s.email}>
                    <td>{s.email}</td>
                    <td>{s.name || "—"}</td>
                    <td>{s.source}</td>
                    <td><span className={`adm-pill ${s.subscribed ? "" : "prio-attention"}`}>{s.subscribed ? "subscribed" : "unsubscribed"}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="adm-card">
          <h2>Campaign history</h2>
          {(campaigns ?? []).length === 0 ? (
            <p className="adm-empty">No campaigns yet.</p>
          ) : (
            <table className="adm-table">
              <thead><tr><th>Subject</th><th>Sent</th><th>Status</th></tr></thead>
              <tbody>
                {(campaigns ?? []).map((c, i) => (
                  <tr key={i}>
                    <td>{c.subject}</td>
                    <td>{c.sent_count}/{c.audience_count}</td>
                    <td><span className="adm-pill">{c.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
