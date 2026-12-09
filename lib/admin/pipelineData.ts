import "server-only";
import { stripTags } from "@/lib/text";
import { productionColumnFor } from "@/lib/orderProduction";
import { createAdminClient } from "@/lib/supabase/admin";
import { columnOf, type PipelineCard } from "@/lib/pipeline";
import { trackingUrl } from "@/lib/shipmentTracking";
import { siteUrl } from "@/lib/journey/notify";

/* Cards for the admin pipeline: open items, plus closed ones from the last 30 days. */
export async function getPipelineCards(): Promise<PipelineCard[]> {
  const db = createAdminClient();
  const since = Date.now() - 30 * 24 * 60 * 60 * 1000;
  const cards: PipelineCard[] = [];

  const { data: bookings } = await db
    .from("bookings")
    .select("id, status, appointment_when, appointment_type, details, is_medical, created_at")
    .order("created_at", { ascending: false })
    .limit(300);
  for (const b of bookings ?? []) {
    const d = (b.details ?? {}) as { fullName?: string; email?: string; purpose?: string; aftercare?: { need?: string | null } | null };
    const track = d.purpose === "aftercare" ? "aftercare" : "consultation";
    const col = columnOf(track, String(b.status));
    if (!col) continue;
    if (col.closed && new Date(b.created_at).getTime() < since) continue;
    cards.push({
      id: b.id,
      track,
      status: String(b.status),
      name: d.fullName || "Client",
      email: d.email ?? null,
      title: b.appointment_when || "Time to be confirmed",
      sub: [(b.appointment_type || "").replace(/^Aftercare visit · /, ""), d.aftercare?.need].filter(Boolean).join(" · ") || "—",
      href: `/admin/consultations/${b.id}`,
      medical: Boolean(b.is_medical),
      createdAt: b.created_at,
    });
  }

  const { data: reqs } = await db
    .from("form_submissions")
    .select("id, created_at, client_name, data")
    .eq("type", "builder_request")
    .order("created_at", { ascending: false })
    .limit(200);
  for (const r of reqs ?? []) {
    const d = (r.data ?? {}) as { status?: string; summary?: string; reference?: string; category?: string; contact?: { email?: string; name?: string } };
    const status = d.status || "new";
    const col = columnOf("build", status);
    if (!col) continue;
    if (col.closed && new Date(r.created_at).getTime() < since) continue;
    if (status === "produced" && new Date((d as { producedAt?: string }).producedAt ?? r.created_at).getTime() < since) continue;
    cards.push({
      id: r.id,
      track: "build",
      status,
      name: stripTags(d.contact?.name || r.client_name) || "Client",
      email: d.contact?.email ?? null,
      title: d.summary || "Custom wig",
      sub: d.reference ? `Ref ${d.reference}` : "—",
      href: `/admin/builds/${r.id}`,
      medical: d.category === "medical",
      createdAt: r.created_at,
    });
  }
  cards.push(...(await getOrderProductionCards()));
  cards.push(...(await getShippingCards()));
  return cards;
}

/** Orders from quality approval to delivery (delivered ones for the last 30 days). */
export async function getShippingCards(): Promise<PipelineCard[]> {
  const db = createAdminClient();
  const since = Date.now() - 30 * 24 * 60 * 60 * 1000;
  const site = siteUrl();
  const { data: journeys } = await db
    .from("order_journeys")
    .select("id, user_id, shopify_order_name, fulfilment_status, consultation_id, delivered_at, created_at")
    .in("fulfilment_status", ["approved", "ready_for_dispatch", "dispatched", "in_transit", "out_for_delivery", "delivered"])
    .order("created_at", { ascending: false })
    .limit(300);
  const rows = (journeys ?? []).filter((j) => j.fulfilment_status !== "delivered" || (j.delivered_at && new Date(j.delivered_at).getTime() >= since));
  if (!rows.length) return [];
  const ids = rows.map((j) => j.id);
  const users = [...new Set(rows.map((j) => j.user_id).filter(Boolean))] as string[];
  const consults = [...new Set(rows.map((j) => j.consultation_id).filter(Boolean))] as string[];
  const [{ data: ships }, { data: profs }, { data: bks }] = await Promise.all([
    db.from("shipments").select("id, order_journey_id, carrier, tracking_number, created_at").in("order_journey_id", ids).order("created_at", { ascending: false }),
    users.length ? db.from("profiles").select("id, full_name, email").in("id", users) : Promise.resolve({ data: [] }),
    consults.length ? db.from("bookings").select("id, details").in("id", consults) : Promise.resolve({ data: [] }),
  ]);
  const shipBy = new Map<string, { id: string; carrier: string | null; tracking_number: string | null }>();
  for (const sh of ships ?? []) if (sh.order_journey_id && !shipBy.has(sh.order_journey_id)) shipBy.set(sh.order_journey_id, sh);
  const profBy = new Map((profs ?? []).map((p: { id: string; full_name?: string; email?: string }) => [p.id, p]));
  const bkBy = new Map((bks ?? []).map((b: { id: string; details: { fullName?: string; email?: string } | null }) => [b.id, b.details ?? {}]));
  return rows.map((j) => {
    const p = j.user_id ? profBy.get(j.user_id) : undefined;
    const bd = j.consultation_id ? bkBy.get(j.consultation_id) : undefined;
    const sh = shipBy.get(j.id);
    return {
      id: j.id,
      track: "shipping" as const,
      status: String(j.fulfilment_status),
      name: p?.full_name || bd?.fullName || p?.email || "Client",
      email: p?.email || bd?.email || null,
      title: `Order ${j.shopify_order_name || j.id.slice(0, 8)}`,
      sub: sh?.tracking_number ? `${sh.carrier || "Carrier"} · ${sh.tracking_number}` : "Not shipped yet",
      href: `/admin/orders/${j.id}`,
      createdAt: j.created_at,
      trackUrl: sh ? trackingUrl(site, sh.id) : null,
    };
  });
}

/** Consultation orders (made in-house) shown in the custom-build board's production columns. */
export async function getOrderProductionCards(): Promise<PipelineCard[]> {
  const db = createAdminClient();
  const since = Date.now() - 30 * 24 * 60 * 60 * 1000;
  const { data: js } = await db
    .from("order_journeys")
    .select("id, user_id, consultation_id, shopify_order_name, shopify_draft_order_id, fulfilment_status, final_price, price_source, created_at, updated_at")
    .neq("price_source", "custom_quote")
    .not("consultation_id", "is", null)
    .in("fulfilment_status", ["confirmed", "paid", "in_production", "approved", "ready_for_dispatch"])
    .order("created_at", { ascending: false })
    .limit(200);
  const rows = (js ?? [])
    .map((j) => ({ j, col: productionColumnFor(String(j.fulfilment_status), Boolean(j.shopify_draft_order_id)) }))
    .filter((x) => x.col && !(x.col === "produced" && new Date(x.j.updated_at ?? x.j.created_at).getTime() < since));
  if (!rows.length) return [];
  const users = [...new Set(rows.map((x) => x.j.user_id).filter(Boolean))] as string[];
  const bks = [...new Set(rows.map((x) => x.j.consultation_id).filter(Boolean))] as string[];
  const [{ data: profs }, { data: bookings }] = await Promise.all([
    users.length ? db.from("profiles").select("id, full_name, email").in("id", users) : Promise.resolve({ data: [] }),
    bks.length ? db.from("bookings").select("id, is_medical, details").in("id", bks) : Promise.resolve({ data: [] }),
  ]);
  const profBy = new Map((profs ?? []).map((p: { id: string; full_name?: string; email?: string }) => [p.id, p]));
  const bkBy = new Map((bookings ?? []).map((b: { id: string; is_medical?: boolean; details: { fullName?: string; email?: string } | null }) => [b.id, b]));
  return rows.map(({ j, col }) => {
    const p = j.user_id ? profBy.get(j.user_id) : undefined;
    const bk = j.consultation_id ? bkBy.get(j.consultation_id) : undefined;
    return {
      id: j.id,
      track: "build" as const,
      status: col!,
      name: stripTags(bk?.details?.fullName || p?.full_name || "") || p?.email || "Client",
      email: bk?.details?.email || p?.email || null,
      title: `Consultation order${j.final_price != null ? ` · $${Number(j.final_price).toLocaleString("en-US")}` : ""}`,
      sub: j.shopify_order_name ? `Order ${j.shopify_order_name}` : "Agreed at consultation",
      href: `/admin/orders/${j.id}`,
      medical: Boolean(bk?.is_medical),
      createdAt: j.created_at,
    };
  });
}
