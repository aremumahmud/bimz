import Link from "next/link";
import { createAdminClient } from "@/lib/supabase/admin";
import IntakeAnswers, { type IntakeRecord } from "@/components/admin/IntakeAnswers";
import { requireStaff } from "@/lib/requireStaff";

export const dynamic = "force-dynamic";

/* All pre-consultation intakes (guests included), newest first. Each opens to
   the full answers; intakes linked to a booking also show on that consultation. */
export default async function IntakesPage() {
  await requireStaff();
  let rows: IntakeRecord[] = [];
  try {
    const db = createAdminClient();
    const { data } = await db
      .from("form_submissions")
      .select("id, created_at, client_name, data")
      .eq("type", "intake")
      .order("created_at", { ascending: false })
      .limit(100);
    rows = (data as IntakeRecord[]) ?? [];
  } catch {
    rows = [];
  }

  return (
    <div className="adm-page">
      <div className="adm-tabs"><Link href="/admin/forms">← Client Forms</Link></div>
      <header className="adm-head">
        <h1>Pre-consultation intakes</h1>
        <p>{rows.length} received · answers clients send before their consultation. Staff only.</p>
      </header>
      {rows.length === 0 ? (
        <p className="adm-empty">No intakes received yet.</p>
      ) : (
        <div className="adm-intake-list">
          {rows.map((r) => (
            <details key={r.id} className="adm-card adm-intake-item">
              <summary className="ia-sum">
                <span className="ia-sum-main">
                  <b>{r.client_name || "Client"}</b>
                  <small>{r.data.email ?? ""}{typeof r.data.answers?.lookingFor === "string" ? ` · ${r.data.answers.lookingFor}` : ""}</small>
                </span>
                <span className="ia-sum-meta">
                  <span className={`ia-yn${r.data.acknowledgments?.privacyNoticeReceived ? " yes" : ""}`}>{r.data.acknowledgments?.privacyNoticeReceived ? "Privacy ✓" : "Privacy !"}</span>
                  <span>{new Date(r.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</span>
                  {r.data.bookingId ? <Link href={`/admin/consultations/${r.data.bookingId}`}>Consultation →</Link> : <span className="adm-muted">No booking yet</span>}
                </span>
              </summary>
              <IntakeAnswers rec={r} />
            </details>
          ))}
        </div>
      )}
    </div>
  );
}
