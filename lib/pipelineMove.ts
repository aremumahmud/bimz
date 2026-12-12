import { NextResponse } from "next/server";
import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { TRACKS, columnOf, stageIndex, type TrackKey } from "@/lib/pipeline";
import { setBuildStep } from "@/lib/buildProduction";
import { advanceOrderProduction, productionColumnFor } from "@/lib/orderProduction";
import { bookingStatusEmail, buildStatusEmail, shippingStatusEmail, sendStatusEmail } from "@/lib/pipelineEmails";
import { trackingUrl, carrierTrackingUrl } from "@/lib/shipmentTracking";
import { emit } from "@/lib/journey/events";
import { makeManageToken, manageUrl } from "@/lib/bookingAccess";
import { siteUrl } from "@/lib/journey/notify";

/* Staff: move a pipeline card to a new status, optionally emailing the client.
   Bookings (consultations + aftercare visits) and custom-build requests.
   Same rules as the consultation page (e.g. no two confirmed bookings in one slot). */
export type MoveBody = { track?: TrackKey; id?: string; status?: string; notify?: boolean; carrier?: string; tracking?: string; eta?: string };

/** Move one card (shared by the board's drag-and-drop and approved Bimz AI moves). */
export async function movePipelineCard(staff: { id: string; email?: string | null }, b: MoveBody): Promise<NextResponse> {
  const track = b.track;
  if (!track || !(track in TRACKS) || !b.id || !b.status) return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  const col = columnOf(track, b.status);
  if (!col) return NextResponse.json({ error: "Unknown status for this track." }, { status: 400 });

  const db = createAdminClient();
  const site = siteUrl();
  let emailTo: string | null = null;
  let msg: { subject: string; html: string } | null = null;
  let ref: Record<string, unknown> = {};

  if (track === "shipping") {
    return moveShipment(db, b.id, b.status, Boolean(b.notify), { carrier: b.carrier, tracking: b.tracking, eta: b.eta }, site);
  }

  if (track === "build") {
    const { data: row } = await db.from("form_submissions").select("id, type, client_name, client_user_id, data").eq("id", b.id).maybeSingle();
    if (!row || row.type !== "builder_request") {
      // Consultation orders share the production columns of this board.
      const { data: oj } = await db.from("order_journeys").select("id, fulfilment_status, shopify_draft_order_id").eq("id", b.id).maybeSingle();
      if (!oj) return NextResponse.json({ error: "Request not found." }, { status: 404 });
      const current = productionColumnFor(String(oj.fulfilment_status), Boolean(oj.shopify_draft_order_id));
      if (b.status === current) return NextResponse.json({ ok: true, emailed: false });
      if (b.status === "in_production" || b.status === "produced") {
        const r = await advanceOrderProduction(db, oj.id, b.status, { by: staff.email ?? null, notify: Boolean(b.notify) });
        return r.ok ? NextResponse.json({ ok: true, emailed: r.emailed }) : NextResponse.json({ error: r.error }, { status: r.code });
      }
      if (b.status === "paid") return NextResponse.json({ error: "Payment is confirmed by Shopify — use “Check payment with Shopify” on the order page." }, { status: 409 });
      return NextResponse.json({ error: "Consultation orders only move through Paid → In production → Made here. Open the order for anything else." }, { status: 409 });
    }
    const d = (row.data ?? {}) as Record<string, unknown>;
    if (b.status === "quote_sent" && !d.quote) return NextResponse.json({ error: "Send the quote from the request page — it includes the price and the client's approval link." }, { status: 409 });
    if (b.status === "invoiced" && !d.invoice) return NextResponse.json({ error: "Create the invoice from the request page." }, { status: 409 });
    if (b.status === "paid" || b.status === "in_production" || b.status === "produced") {
      const r = await setBuildStep(db, { id: row.id, client_name: row.client_name, data: d }, b.status, { by: staff.email ?? "Staff", notify: Boolean(b.notify), userId: (row as { client_user_id?: string | null }).client_user_id ?? null });
      return r.ok ? NextResponse.json({ ok: true, emailed: r.emailed }) : NextResponse.json({ error: r.error }, { status: r.code });
    }
    if (["invoiced", "accepted", "quote_sent", "reviewing", "new", "declined"].includes(b.status) && ["paid", "in_production", "produced"].includes(String(d.status))) {
      return NextResponse.json({ error: "This piece is already paid for — it can't move back to an earlier stage." }, { status: 409 });
    }
    const { error } = await db
      .from("form_submissions")
      .update({ data: { ...d, status: b.status, statusUpdatedAt: new Date().toISOString(), statusUpdatedBy: staff.email } })
      .eq("id", b.id);
    if (error) return NextResponse.json({ error: "Couldn't save." }, { status: 500 });
    const contact = (d.contact ?? {}) as { email?: string; name?: string };
    emailTo = contact.email ?? null;
    ref = { requestId: row.id, status: b.status };
    if (b.notify && col.email && emailTo) {
      msg = buildStatusEmail(b.status, { name: contact.name || row.client_name || "", email: emailTo, reference: (d.reference as string) ?? null, summary: (d.summary as string) ?? null, site });
    }
  } else {
    const { data: bk } = await db.from("bookings").select("id, status, appointment_when, appointment_type, details").eq("id", b.id).maybeSingle();
    if (!bk) return NextResponse.json({ error: "Booking not found." }, { status: 404 });
    const details = (bk.details ?? {}) as Record<string, unknown> & { fullName?: string; email?: string; manageTokenHashes?: string[] };
    const isAftercare = details.purpose === "aftercare";
    if ((track === "aftercare") !== isAftercare) return NextResponse.json({ error: "This card belongs to the other track." }, { status: 400 });

    if (b.status === "confirmed" && bk.appointment_when) {
      const { data: clash } = await db.from("bookings").select("id").eq("appointment_when", bk.appointment_when).eq("status", "confirmed").neq("id", bk.id).limit(1);
      if (clash && clash.length) return NextResponse.json({ error: "Another booking is already confirmed for that slot." }, { status: 409 });
    }

    // A confirmation email carries a fresh private "change your time" link (earlier links keep working).
    let manageLink: string | null = null;
    let nextDetails = details;
    if (b.notify && b.status === "confirmed") {
      const t = makeManageToken();
      nextDetails = { ...details, manageTokenHashes: [...(details.manageTokenHashes ?? []), t.hash].slice(-5) };
      manageLink = manageUrl(site, { bookingId: bk.id, token: t.token, appointmentType: bk.appointment_type, when: bk.appointment_when, studio: (details as { studio?: string }).studio ?? null });
    }
    const { error } = await db.from("bookings").update({ status: b.status, details: nextDetails }).eq("id", bk.id);
    if (error) return NextResponse.json({ error: "Couldn't save." }, { status: 500 });

    emailTo = details.email ?? null;
    ref = { bookingId: bk.id, status: b.status };
    if (b.notify && col.email && emailTo) {
      msg = bookingStatusEmail(b.status, { name: details.fullName || "", email: emailTo, when: bk.appointment_when, type: bk.appointment_type, where: (details as { where?: string }).where ?? null, aftercare: isAftercare, manageLink, site });
    }
  }

  let emailed = false;
  let emailError: string | null = null;
  if (msg && emailTo) {
    const r = await sendStatusEmail(emailTo, `pipeline_${track}_${b.status}`, ref, msg).catch((e) => ({ ok: false, error: String(e) }));
    emailed = Boolean(r.ok);
    if (!r.ok) emailError = (r as { error?: string }).error || "Email not sent";
  } else if (b.notify && col.email && !emailTo) {
    emailError = "No email address on file for this client.";
  }
  return NextResponse.json({ ok: true, emailed, emailError });
}


/* ---------------- shipping (order journeys + shipments) ---------------- */
async function moveShipment(
  db: ReturnType<typeof createAdminClient>,
  journeyId: string,
  to: string,
  notify: boolean,
  parcel: { carrier?: string; tracking?: string; eta?: string },
  site: string,
) {
  const { data: j } = await db.from("order_journeys").select("id, user_id, shopify_order_name, fulfilment_status, consultation_id").eq("id", journeyId).maybeSingle();
  if (!j) return NextResponse.json({ error: "Order not found." }, { status: 404 });
  const from = String(j.fulfilment_status);
  if (stageIndex("shipping", from) < 0) {
    return NextResponse.json({ error: "This order isn't ready to ship yet — it reaches the Shipping board once it's paid and made." }, { status: 409 });
  }
  if (from === "delivered") return NextResponse.json({ error: "This order is already delivered." }, { status: 409 });
  if (from === to) return NextResponse.json({ ok: true, emailed: false });
  const forward = stageIndex("shipping", to) > stageIndex("shipping", from);
  const clean = (v: unknown, n: number) => (typeof v === "string" ? v.trim().slice(0, n) : "");
  const nowIso = new Date().toISOString();

  // The latest shipment for this order (created on dispatch).
  const latest = async () =>
    (await db.from("shipments").select("id, carrier, tracking_number, estimated_delivery").eq("order_journey_id", j.id).order("created_at", { ascending: false }).limit(1).maybeSingle()).data;

  if (to === "dispatched" && forward) {
    const tracking = clean(parcel.tracking, 80);
    if (!tracking) return NextResponse.json({ error: "Add a tracking number to dispatch." }, { status: 400 });
    const eta = parcel.eta && !Number.isNaN(Date.parse(parcel.eta)) ? new Date(parcel.eta).toISOString() : null;
    const { error } = await db.from("shipments").insert({
      order_journey_id: j.id,
      user_id: j.user_id ?? null,
      carrier: clean(parcel.carrier, 60) || null,
      tracking_number: tracking,
      shipping_date: nowIso,
      estimated_delivery: eta,
      delivery_status: "in_transit",
    });
    if (error) return NextResponse.json({ error: "Couldn't record the shipment." }, { status: 500 });
  }

  // Claim the move from the status we read (a second, simultaneous move loses).
  if (to === "delivered" && forward) {
    const { data: claimed } = await db.from("order_journeys").update({ fulfilment_status: "delivered", stage: "delivery" }).eq("id", j.id).eq("fulfilment_status", from).select("id");
    if (!claimed?.length) return NextResponse.json({ error: "This order just changed — refresh and try again." }, { status: 409 });
  }
  if (to === "delivered" && forward) {
    // Marks delivered, schedules the day-5 aftercare check-in, and sends the arrival + review email.
    await db.from("shipments").update({ delivery_status: "delivered", delivered_at: nowIso }).eq("order_journey_id", j.id);
    await emit("shipment.delivered", { userId: j.user_id, orderJourneyId: j.id, payload: { deliveredAt: nowIso, notify } });
  } else {
    const stage = ["dispatched", "in_transit", "out_for_delivery"].includes(to) ? "dispatch" : "fulfilment";
    const { error } = await db.from("order_journeys").update({ fulfilment_status: to, stage }).eq("id", j.id);
    if (error) return NextResponse.json({ error: "Couldn't save." }, { status: 500 });
    if (["in_transit", "out_for_delivery"].includes(to)) await db.from("shipments").update({ delivery_status: to }).eq("order_journey_id", j.id).neq("delivery_status", "delivered");
  }

  const ship = await latest();
  const trackUrl = ship ? trackingUrl(site, ship.id) : null;

  // Client contact: their account, else the email on their consultation booking.
  let email: string | null = null;
  let name = "";
  if (j.user_id) {
    const { data: p } = await db.from("profiles").select("email, full_name").eq("id", j.user_id).maybeSingle();
    email = (p?.email as string) ?? null;
    name = (p?.full_name as string) ?? "";
  }
  if (!email && j.consultation_id) {
    const { data: bk } = await db.from("bookings").select("details").eq("id", j.consultation_id).maybeSingle();
    const d = (bk?.details ?? {}) as { email?: string; fullName?: string };
    email = d.email ?? null;
    name = name || d.fullName || "";
  }

  let emailed = false;
  let emailError: string | null = null;
  if (notify && forward && to !== "delivered") {
    const msg = shippingStatusEmail(to, {
      name,
      orderName: j.shopify_order_name,
      carrier: ship?.carrier,
      tracking: ship?.tracking_number,
      eta: ship?.estimated_delivery ? new Date(ship.estimated_delivery).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }) : null,
      trackLink: trackUrl,
      carrierLink: carrierTrackingUrl(ship?.carrier, ship?.tracking_number),
    });
    if (msg && email) {
      const r = await sendStatusEmail(email, `shipping_${to}`, { orderJourneyId: j.id, status: to }, msg).catch((e) => ({ ok: false, error: String(e) }));
      emailed = Boolean(r.ok);
      if (!r.ok) emailError = (r as { error?: string }).error || "Email not sent";
    } else if (!email) emailError = "No email address on file for this client.";
  } else if (to === "delivered" && forward && notify) {
    emailed = Boolean(email); // the "it's arrived" email is sent by the delivery event
    if (!email) emailError = "No email address on file for this client.";
  }
  return NextResponse.json({ ok: true, emailed, emailError, trackUrl });
}
