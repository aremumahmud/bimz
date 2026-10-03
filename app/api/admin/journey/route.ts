import { NextResponse } from "next/server";
import { getStaffUser } from "@/lib/authz";
import { createAdminClient } from "@/lib/supabase/admin";
import { emit } from "@/lib/journey/events";
import { createCustomDraftOrder } from "@/lib/shopify/draftOrders";
import { prepareConsultationBrief } from "@/lib/ai/actions";
import { sendEmail } from "@/lib/email/resend";
import { emailShell } from "@/lib/email/template";
import { getReadiness, isMedicalBooking } from "@/lib/server/medicalGate";

export const runtime = "nodejs";

// Staff-only journey actions (spec §7–§16). Each mutates via the service-role
// client and drives the event bus; AI here only *prepares* (briefs), never decides.
export async function POST(req: Request) {
  const staff = await getStaffUser();
  if (!staff) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = createAdminClient();
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const action = b.action as string;

  try {
    switch (action) {
      case "generate_brief": {
        const bookingId = b.bookingId as string;
        const { data: bk } = await db
          .from("bookings")
          .select("id, user_id, is_medical, details, configuration_id")
          .eq("id", bookingId)
          .maybeSingle();
        if (!bk) return NextResponse.json({ error: "Booking not found" }, { status: 404 });
        const { data: cfg } = bk.configuration_id
          ? await db.from("configurations").select("*").eq("id", bk.configuration_id).maybeSingle()
          : { data: null };
        const { data: prof } = bk.user_id
          ? await db.from("profiles").select("data, full_name").eq("id", bk.user_id).maybeSingle()
          : { data: null };
        const brief = await prepareConsultationBrief({
          customerName: (prof?.full_name as string) ?? (bk.details as { fullName?: string })?.fullName,
          journeyType: bk.is_medical ? "medical" : "fashion",
          preferences: (cfg as Record<string, unknown>) ?? {},
          profile: (prof?.data as Record<string, unknown>) ?? {},
        });
        await db.from("bookings").update({ brief }).eq("id", bookingId);
        return NextResponse.json({ ok: true, brief });
      }

      case "send_prep": {
        const bookingId = b.bookingId as string;
        const { data: bk } = await db.from("bookings").select("id, user_id, details").eq("id", bookingId).maybeSingle();
        if (!bk) return NextResponse.json({ error: "Booking not found" }, { status: 404 });
        const details = (bk.details as { fullName?: string; email?: string }) ?? {};
        const { data: prep } = await db
          .from("consultation_prep")
          .insert({ booking_id: bookingId, user_id: bk.user_id, email: details.email ?? null, name: details.fullName ?? null, status: "sent" })
          .select("token")
          .maybeSingle();
        const origin = new URL(req.url).origin;
        const link = `${origin}/prepare/${prep?.token}`;
        if (details.email) {
          await sendEmail({
            to: details.email,
            subject: "A few details before your Bimz Hair consultation",
            html: emailShell(
              `Hi ${details.fullName?.split(" ")[0] ?? "there"},`,
              `<p>We're looking forward to your consultation. To make the most of our time together, could you share a few details and any photos beforehand?</p>
               <p>It only takes a couple of minutes:</p>
               <p><a href="${link}" style="display:inline-block;background:#7a55d6;color:#fff;text-decoration:none;padding:11px 22px;border-radius:999px;font-weight:bold">Fill in my details</a></p>
               <p style="font-size:13px;color:#9a93a3">Or paste this link: ${link}</p>`,
            ),
          });
        }
        return NextResponse.json({ ok: true, link, emailed: !!details.email });
      }

      case "set_booking_status": {
        const bookingId = b.bookingId as string;
        const status = b.status as string;
        const allowed = ["requested", "confirmed", "completed", "cancelled", "no_show"];
        if (!bookingId || !allowed.includes(status)) return NextResponse.json({ error: "Invalid status" }, { status: 400 });
        // Guard double-booking at confirm: block if another booking already holds the slot.
        if (status === "confirmed") {
          const { data: bk } = await db.from("bookings").select("appointment_when").eq("id", bookingId).maybeSingle();
          if (bk?.appointment_when) {
            const { data: clash } = await db
              .from("bookings")
              .select("id")
              .eq("appointment_when", bk.appointment_when)
              .eq("status", "confirmed")
              .neq("id", bookingId)
              .limit(1);
            if (clash && clash.length) return NextResponse.json({ error: "Another booking is already confirmed for that slot." }, { status: 409 });
          }
        }
        await db.from("bookings").update({ status }).eq("id", bookingId);
        return NextResponse.json({ ok: true, status });
      }

      case "create_spec": {
        const { data: spec } = await db
          .from("specifications")
          .insert({
            user_id: (b.userId as string) ?? null,
            consultation_id: (b.consultationId as string) ?? null,
            size: (b.size as string) ?? null,
            texture: (b.texture as string) ?? null,
            colour: (b.colour as string) ?? null,
            length: (b.length as string) ?? null,
            density: (b.density as string) ?? null,
            construction: (b.construction as string) ?? null,
            cap: (b.cap as string) ?? null,
            special: (b.special as string) ?? null,
            status: "draft",
            created_by: staff.id,
          })
          .select("id")
          .maybeSingle();
        if (b.consultationId && spec?.id) await db.from("bookings").update({ specification_id: spec.id }).eq("id", b.consultationId as string);
        return NextResponse.json({ ok: true, specificationId: spec?.id });
      }

      case "confirm_spec": {
        const specId = b.specId as string;
        const finalPrice = Number(b.finalPrice) || null;
        await db.from("specifications").update({ status: "confirmed", confirmed_at: new Date().toISOString() }).eq("id", specId);
        const { data: spec } = await db.from("specifications").select("user_id, consultation_id").eq("id", specId).maybeSingle();
        // Create the journey spine (pre-order). Payment happens via draft-order invoice.
        const { data: journey } = await db
          .from("order_journeys")
          .insert({
            user_id: spec?.user_id ?? null,
            consultation_id: spec?.consultation_id ?? null,
            specification_id: specId,
            final_price: finalPrice,
            price_source: (b.priceSource as string) ?? "consultant_adjusted",
            stage: "specification",
            fulfilment_status: "confirmed",
          })
          .select("id")
          .maybeSingle();
        await emit("specification.confirmed", { userId: spec?.user_id, orderJourneyId: journey?.id, payload: { specId } });
        return NextResponse.json({ ok: true, journeyId: journey?.id });
      }

      case "create_draft_order": {
        const journeyId = b.journeyId as string;
        const { data: j } = await db.from("order_journeys").select("id, user_id, final_price, consultation_id").eq("id", journeyId).maybeSingle();
        if (!j) return NextResponse.json({ error: "Journey not found" }, { status: 404 });
        // §12 medical gate: block the invoice for a medical journey until the
        // customer's intake + consent are complete (enforced server-side).
        if (await isMedicalBooking(j.consultation_id as string | null)) {
          const r = await getReadiness(j.user_id as string | null);
          if (!r.ready) return NextResponse.json({ error: `Medical prerequisites incomplete: missing ${r.missing.join(", ")}. The customer must finish these before an invoice can be created.` }, { status: 409 });
        }
        const { data: prof } = j.user_id ? await db.from("profiles").select("email").eq("id", j.user_id).maybeSingle() : { data: null };
        const price = Number(b.price) || Number(j.final_price) || 0;
        const draft = await createCustomDraftOrder({
          email: (prof?.email as string) ?? undefined,
          lines: [{ title: (b.title as string) || "Custom wig (consultation-agreed)", price }],
          note: "Bimz custom specification — agreed at consultation.",
        });
        await db.from("order_journeys").update({ shopify_draft_order_id: draft.id.split("/").pop(), stage: "payment" }).eq("id", journeyId);
        return NextResponse.json({ ok: true, invoiceUrl: draft.invoiceUrl, name: draft.name });
      }

      case "supplier_confirmed": {
        const journeyId = b.journeyId as string;
        await db.from("supplier_tasks").update({ status: "confirmed", response: b.response ?? {} }).eq("order_journey_id", journeyId);
        await emit("supplier.confirmed", { orderJourneyId: journeyId });
        return NextResponse.json({ ok: true });
      }

      case "mark_received": {
        await emit("product.received", { orderJourneyId: b.journeyId as string });
        return NextResponse.json({ ok: true });
      }

      case "quality_decision": {
        const journeyId = b.journeyId as string;
        const decision = b.decision as string;
        await db
          .from("quality_checks")
          .update({ decision, notes: (b.notes as string) ?? null, checked_by: staff.id, checklist: b.checklist ?? {} })
          .eq("order_journey_id", journeyId);
        if (decision === "approved") await emit("quality.approved", { orderJourneyId: journeyId });
        else await emit("quality.rejected", { orderJourneyId: journeyId, payload: { decision } });
        return NextResponse.json({ ok: true });
      }

      case "dispatch": {
        const journeyId = b.journeyId as string;
        const { data: j } = await db.from("order_journeys").select("user_id").eq("id", journeyId).maybeSingle();
        await db.from("shipments").insert({
          order_journey_id: journeyId,
          user_id: j?.user_id ?? null,
          carrier: (b.carrier as string) ?? null,
          tracking_number: (b.tracking as string) ?? null,
          shipping_date: new Date().toISOString(),
          delivery_status: "in_transit",
        });
        await emit("shipment.dispatched", { orderJourneyId: journeyId });
        return NextResponse.json({ ok: true });
      }

      case "mark_delivered": {
        const journeyId = b.journeyId as string;
        const { data: j } = await db.from("order_journeys").select("user_id").eq("id", journeyId).maybeSingle();
        await db.from("shipments").update({ delivery_status: "delivered", delivered_at: new Date().toISOString() }).eq("order_journey_id", journeyId);
        await emit("shipment.delivered", { userId: j?.user_id, orderJourneyId: journeyId, payload: { deliveredAt: new Date().toISOString() } });
        return NextResponse.json({ ok: true });
      }

      default:
        return NextResponse.json({ error: "Unknown action" }, { status: 400 });
    }
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 502 });
  }
}
