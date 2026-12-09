import Link from "next/link";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireStaff } from "@/lib/requireStaff";

export const dynamic = "force-dynamic";

const FORMS = [
  { href: "/admin/forms/medical-history", title: "Medical History & Hair-Loss Assessment", blurb: "Private consultation worksheet — reason for consultation, health & treatment history, fit assessment, specialist notes." },
  { href: "/admin/forms/wig-order", title: "Custom Wig Order & Measurement", blurb: "Specification and fit record — order info, measurements, hair & cap specs, design approval, sign-off." },
];

const TYPE_LABEL: Record<string, string> = {
  medical_assessment: "Medical History",
  wig_order: "Wig Order",
  builder_request: "Builder request (quote)",
  intake: "Pre-consultation intake",
};

export default async function FormsPage() {
  await requireStaff();
  let recent: { id: string; type: string; client_name: string | null; created_at: string }[] = [];
  try {
    const db = createAdminClient();
    const { data } = await db.from("form_submissions").select("id, type, client_name, created_at").order("created_at", { ascending: false }).limit(30);
    recent = data ?? [];
  } catch {
    /* table not migrated yet — show the blank state */
  }

  return (
    <div className="adm-page">
      <header className="adm-head">
        <h1>Client Forms</h1>
        <p>Complete a clinical form with a client during or after their consultation. Records are stored privately and visible to staff only.</p>
      </header>

      <section className="adm-forms-grid">
        <Link href="/admin/forms/requests" className="adm-form-card">
          <h2>Estimate requests</h2>
          <p>Custom-wig designs from the builder. Move each one along and approve wig names — clients follow it in My Bimz.</p>
          <span className="adm-form-start">View requests →</span>
        </Link>
        <Link href="/admin/forms/intakes" className="adm-form-card">
          <h2>Pre-consultation intakes</h2>
          <p>Answers clients send before their consultation, with their privacy-notice acknowledgment. Guests included.</p>
          <span className="adm-form-start">View intakes →</span>
        </Link>
        {FORMS.map((f) => (
          <Link key={f.href} href={f.href} className="adm-form-card">
            <h2>{f.title}</h2>
            <p>{f.blurb}</p>
            <span className="adm-form-start">New form →</span>
          </Link>
        ))}
      </section>

      <section className="adm-report-group">
        <h2 className="adm-report-h">Recent submissions · {recent.length}</h2>
        {recent.length === 0 ? (
          <p className="adm-empty">No forms completed yet.</p>
        ) : (
          <table className="adm-table">
            <thead><tr><th>Form</th><th>Client</th><th>Completed</th></tr></thead>
            <tbody>
              {recent.map((r) => (
                <tr key={r.id}>
                  <td>{TYPE_LABEL[r.type] ?? r.type}</td>
                  <td>{r.client_name || "—"}</td>
                  <td>{new Date(r.created_at).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
