import { createAdminClient } from "@/lib/supabase/admin";
import ReviewModeration from "@/components/admin/ReviewModeration";
import { requireStaff } from "@/lib/requireStaff";

export const dynamic = "force-dynamic";

export default async function ReviewsAdminPage() {
  await requireStaff();
  const db = createAdminClient();
  const { data } = await db
    .from("reviews")
    .select("id, name, rating, body, image_url, status, submitted_at")
    .in("status", ["submitted", "published", "rejected"])
    .order("submitted_at", { ascending: false, nullsFirst: false })
    .limit(100);
  const rows = data ?? [];
  const pending = rows.filter((r) => r.status === "submitted");

  return (
    <div className="adm-page">
      <header className="adm-head"><h1>Reviews</h1><p>Moderate customer reviews. Published reviews appear on the storefront. {pending.length} awaiting review.</p></header>
      <div className="adm-card">
        {rows.length === 0 ? (
          <p className="adm-empty">No reviews yet. They arrive here after a customer submits the review link sent at delivery.</p>
        ) : (
          <div className="adm-reviews">
            {rows.map((r) => (
              <div className={`adm-review ${r.status}`} key={r.id}>
                {r.image_url ? <img className="adm-review-img" src={r.image_url} alt="" /> : null}
                <div className="adm-review-body">
                  <div className="adm-review-top">
                    <span className="adm-review-stars">{"★".repeat(r.rating ?? 0)}{"☆".repeat(5 - (r.rating ?? 0))}</span>
                    <b>{r.name || "Anonymous"}</b>
                    <span className={`adm-pill`}>{r.status}</span>
                  </div>
                  <p>{r.body || <em className="adm-muted">No written comment</em>}</p>
                  <ReviewModeration id={r.id} status={r.status} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
