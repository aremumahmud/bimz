import { createAdminClient } from "@/lib/supabase/admin";
import ReviewForm from "@/components/ReviewForm";

export const dynamic = "force-dynamic";

export default async function ReviewPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const db = createAdminClient();
  const { data: review } = await db.from("reviews").select("token, name, status").eq("token", token).maybeSingle();

  if (!review) {
    return (
      <section className="view"><div className="wrap prep-wrap"><div className="prep-card"><h1>Link not found</h1><p>This review link isn&apos;t valid. Questions? Email hello@bimzhair.com.</p></div></div></section>
    );
  }
  if (review.status === "submitted" || review.status === "published") {
    return (
      <section className="view"><div className="wrap prep-wrap"><div className="prep-card prep-done"><div className="prep-done-ic">✓</div><h1>Thank you!</h1><p>We&apos;ve got your review — we really appreciate it.</p></div></div></section>
    );
  }

  return (
    <section className="view">
      <div className="wrap prep-wrap">
        <div className="prep-intro">
          <div className="eyebrow">Your experience</div>
          <h1>How did we do?</h1>
          <p>We&apos;d love to hear how you&apos;re getting on with your piece. It only takes a moment.</p>
        </div>
        <ReviewForm token={review.token} name={review.name ?? ""} />
      </div>
    </section>
  );
}
