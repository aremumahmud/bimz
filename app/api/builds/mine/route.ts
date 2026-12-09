import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isExpired, quoteUrl, type Quote } from "@/lib/buildQuote";
import { siteUrl } from "@/lib/journey/notify";
import { trackingUrl } from "@/lib/shipmentTracking";

export const runtime = "nodejs";

/** The open quote (price + private link) while the client can still answer it. */
function quoteFor(id: string, d: Record<string, unknown>) {
  const q = d.quote as Quote | undefined;
  if (!q) return null;
  const open = d.status === "quote_sent" && !q.response && !isExpired(q);
  return { price: q.price, validUntil: q.validUntil, response: q.response ?? null, link: open ? quoteUrl(siteUrl(), id, q.version) : null };
}

/* The signed-in client's own custom-wig estimate requests, with status.
   Requests live in the staff-only form_submissions table, so this returns
   only safe, client-facing fields — never contact details of others or
   staff-internal data. Guest requests made with the same confirmed email
   are attached to the account first. */
export async function GET() {
  let user: { id: string; email?: string | null; email_confirmed_at?: string | null } | null = null;
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getUser();
    user = data.user ?? null;
  } catch {
    user = null;
  }
  if (!user) return NextResponse.json({ error: "Not signed in." }, { status: 401 });

  const db = createAdminClient();
  const email = (user.email || "").trim().toLowerCase();
  if (email && user.email_confirmed_at) {
    const pattern = email.replace(/[\\%_]/g, (c) => `\\${c}`);
    await db
      .from("form_submissions")
      .update({ client_user_id: user.id })
      .eq("type", "builder_request")
      .is("client_user_id", null)
      .ilike("data->contact->>email", pattern);
  }

  const { data, error } = await db
    .from("form_submissions")
    .select("id, created_at, data")
    .eq("type", "builder_request")
    .eq("client_user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(20);
  if (error) return NextResponse.json({ error: "Couldn't load your requests." }, { status: 500 });

  // Once a piece is made, show where the parcel is (and its private tracking link).
  const SHIP: Record<string, string> = { approved: "Being packed", ready_for_dispatch: "Packed — ready to ship", dispatched: "On its way", in_transit: "In transit", out_for_delivery: "Out for delivery today", delivered: "Delivered" };
  const jids = (data ?? []).map((r) => (r.data as { status?: string; invoice?: { journeyId?: string } })).filter((d) => d.status === "produced" && d.invoice?.journeyId).map((d) => d.invoice!.journeyId!);
  const [{ data: js }, { data: ships }] = jids.length
    ? await Promise.all([
        db.from("order_journeys").select("id, fulfilment_status").in("id", jids),
        db.from("shipments").select("id, order_journey_id, created_at").in("order_journey_id", jids).order("created_at", { ascending: false }),
      ])
    : [{ data: [] }, { data: [] }];
  const shipping = new Map<string, { label: string; trackUrl: string | null }>();
  for (const j of js ?? []) {
    const sh = (ships ?? []).find((s) => s.order_journey_id === j.id);
    shipping.set(j.id, { label: SHIP[String(j.fulfilment_status)] ?? "Preparing to ship", trackUrl: sh ? trackingUrl(siteUrl(), sh.id) : null });
  }

  const requests = (data ?? []).map((r) => {
    const d = (r.data ?? {}) as Record<string, unknown>;
    return {
      id: r.id,
      reference: d.reference ?? null,
      submittedAt: (d.submittedAt as string) ?? r.created_at,
      summary: d.summary ?? null,
      previewId: d.previewId ?? null,
      status: (d.status as string) || "new",
      statusUpdatedAt: d.statusUpdatedAt ?? null,
      proposedName: d.proposedName ?? null,
      nameStatus: d.proposedNameStatus ?? null,
      approvedName: d.approvedName ?? null,
      clientNote: d.clientNote ?? null,
      quote: quoteFor(r.id, d),
      shipping: (d.invoice as { journeyId?: string } | undefined)?.journeyId ? shipping.get((d.invoice as { journeyId: string }).journeyId) ?? null : null,
    };
  });
  return NextResponse.json({ requests });
}
