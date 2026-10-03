import { createAdminClient } from "@/lib/supabase/admin";
import PrepForm from "@/components/PrepForm";

export const dynamic = "force-dynamic";

export default async function PreparePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const db = createAdminClient();
  const { data: prep } = await db
    .from("consultation_prep")
    .select("token, name, email, status")
    .eq("token", token)
    .maybeSingle();

  if (!prep) {
    return (
      <section className="view"><div className="wrap prep-wrap"><div className="prep-card"><h1>Link not found</h1><p>This preparation link isn&apos;t valid. Please contact us at hello@bimzhair.com.</p></div></div></section>
    );
  }
  if (prep.status === "submitted") {
    return (
      <section className="view"><div className="wrap prep-wrap"><div className="prep-card prep-done"><div className="prep-done-ic">✓</div><h1>Thank you.</h1><p>We&apos;ve received your details — see you at your consultation. If anything changes, email hello@bimzhair.com or call +1 (832) 359-9658.</p></div></div></section>
    );
  }

  return (
    <section className="view">
      <div className="wrap prep-wrap">
        <div className="prep-intro">
          <div className="eyebrow">Before your consultation</div>
          <h1>Help us prepare for you.</h1>
          <p>A few details and any photos help us make the most of your time with us. It only takes a couple of minutes — everything is private.</p>
        </div>
        <PrepForm token={prep.token} name={prep.name ?? ""} email={prep.email ?? ""} />
      </div>
    </section>
  );
}
