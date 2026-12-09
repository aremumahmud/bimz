import { createAdminClient } from "@/lib/supabase/admin";
import Reviews, { type Review } from "./Reviews";

// Server wrapper: render ONLY real, staff-published reviews. If none are
// published yet, the section is omitted entirely (no placeholder testimonials).
export default async function ReviewsSection() {
  let items: Review[] = [];
  try {
    const db = createAdminClient();
    const { data } = await db
      .from("reviews")
      .select("name, rating, body, image_url, submitted_at")
      .eq("status", "published")
      .order("submitted_at", { ascending: false, nullsFirst: false })
      .limit(12);
    items = (data ?? [])
      .filter((r) => (r.body && r.body.trim()) || r.image_url)
      .map((r) => ({ quote: r.body || "", name: r.name || "Bimz client", context: "", rating: r.rating ?? undefined, image: r.image_url ?? null }));
  } catch {
    items = [];
  }

  if (items.length === 0) return null;
  const rated = items.filter((r) => typeof r.rating === "number" && r.rating > 0);
  const average = rated.length ? rated.reduce((t, r) => t + (r.rating as number), 0) / rated.length : null;
  return <Reviews items={items} average={average} count={items.length} />;
}
