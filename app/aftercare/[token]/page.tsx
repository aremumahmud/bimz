import { createAdminClient } from "@/lib/supabase/admin";
import AftercareForm from "@/components/AftercareForm";

export const dynamic = "force-dynamic";

export default async function AftercarePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const db = createAdminClient();
  const { data: row } = await db.from("aftercare").select("token, status, responded_at").eq("token", token).maybeSingle();

  if (!row) {
    return (
      <section className="view"><div className="wrap prep-wrap"><div className="prep-card"><h1>Link not found</h1><p>This check-in link isn&apos;t valid. Questions? Email hello@bimzhair.com.</p></div></div></section>
    );
  }
  if (row.responded_at) {
    return (
      <section className="view"><div className="wrap prep-wrap"><div className="prep-card prep-done"><div className="prep-done-ic">✓</div><h1>Thank you.</h1><p>We&apos;ve got your note — thank you for letting us know.</p></div></div></section>
    );
  }

  return (
    <section className="view">
      <div className="wrap prep-wrap">
        <div className="prep-intro">
          <div className="eyebrow">A quick check-in</div>
          <h1>How are you getting on?</h1>
          <p>Just a few seconds — it helps us take care of you.</p>
        </div>
        <AftercareForm token={row.token} />
      </div>
    </section>
  );
}
