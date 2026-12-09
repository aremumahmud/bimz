import { NextResponse } from "next/server";
import { getStaffUser } from "@/lib/authz";
import { createAdminClient } from "@/lib/supabase/admin";
import { emit } from "@/lib/journey/events";
import { createCustomDraftOrder } from "@/lib/shopify/draftOrders";
import { prepareConsultationBrief } from "@/lib/ai/actions";
import { sendEmail } from "@/lib/email/resend";
import { emailShell } from "@/lib/email/template";
import { getReadiness, isMedicalBooking } from "@/lib/server/medicalGate";
import { clientForms } from "@/lib/admin/consultationData";
import { customerContact } from "@/lib/journey/notify";
import { invoiceEmail } from "@/lib/buildQuote";
import { shopifyInvoicePaid } from "@/lib/buildProduction";
import { advanceOrderProduction } from "@/lib/orderProduction";

/** Style-related answers the AI brief may see. Everything else (health,
    scalp, sensitivities, contact, date of birth, payment) is left out. */
const STYLE_KEYS = [
  "lookingFor", "hopes", "styleLook", "styleLength", "styleTexture", "styleColour", "stylePriorities",
  "wigExperience", "wigLiked", "wigTypes", "budget", "budgetDiscuss", "wearBy", "wearByDate",
  "headMeasurement", "measureAtVisit", "appointmentType", "length", "texture", "colour", "density", "lace", "cap", "style",
];
function pickStyle(src: Record<string, unknown>, rename: Record<string, string> = {}) {
  const out: Record<string, unknown> = {};
  for (const k of STYLE_KEYS) {
    const v = src[k];
    if (v === undefined || v === null || v === "" || (Array.isArray(v) && !v.length)) continue;
    if (typeof v === "object" && !Array.isArray(v)) continue;
    out[rename[k] ?? k] = typeof v === "string" ? v.slice(0, 600) : v;
  }
  return out;
}

const SPEC_FIELDS = ["size", "texture", "colour", "length", "density", "construction", "cap", "special"] as const;
const specValues = (b: Record<string, unknown>) =>
  Object.fromEntries(SPEC_FIELDS.map((f) => [f, typeof b[f] === "string" && (b[f] as string).trim() ? (b[f] as string).trim().slice(0, 1000) : null]));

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
        const details = (bk.details as { fullName?: string; email?: string } | null) ?? {};
        const [{ data: prof }, forms, { data: preps }] = await Promise.all([
          bk.user_id ? db.from("profiles").select("data, full_name").eq("id", bk.user_id).maybeSingle() : Promise.resolve({ data: null }),
          clientForms({ bookingId: bk.id, userId: bk.user_id, email: details.email ?? null }),
          db.from("consultation_prep").select("responses").eq("booking_id", bookingId).eq("status", "submitted").order("submitted_at", { ascending: false }).limit(1),
        ]);
        // Style answers only: health, scalp and contact details never leave Bimz.
        const answers: Record<string, unknown> = {
          ...pickStyle((prof?.data as Record<string, unknown>) ?? {}),
          ...pickStyle((forms.intake?.data.answers as Record<string, unknown>) ?? {}),
          ...pickStyle(((preps?.[0]?.responses as Record<string, unknown>) ?? {}), { lookingFor: "prepLookingFor" }),
        };
        const brief = await prepareConsultationBrief({
          customerName: (prof?.full_name as string) ?? details.fullName,
          journeyType: bk.is_medical ? "medical" : "fashion",
          preferences: (cfg as Record<string, unknown>) ?? {},
          answers,
        });
        if (!brief?.summary) return NextResponse.json({ error: "The AI didn't return a brief. Try again." }, { status: 502 });
        await db.from("bookings").update({ brief }).eq("id", bookingId);
        return NextResponse.json({ ok: true, brief });
      }

      case "send_prep": {
        const bookingId = b.bookingId as string;
        const { data: bk } = await db.from("bookings").select("id, user_id, details").eq("id", bookingId).maybeSingle();
        if (!bk) return NextResponse.json({ error: "Booking not found" }, { status: 404 });
        const details = (bk.details as { fullName?: string; email?: string }) ?? {};
        // Reuse an unanswered link so the client never holds two.
        const { data: open } = await db.from("consultation_prep").select("token").eq("booking_id", bookingId).eq("status", "sent").order("created_at", { ascending: false }).limit(1);
        const { data: prep } = open?.[0]
          ? { data: open[0] }
          : await db
              .from("consultation_prep")
              .insert({ booking_id: bookingId, user_id: bk.user_id, email: details.email ?? null, name: details.fullName ?? null, status: "sent" })
              .select("token")
              .maybeSingle();
        if (!prep?.token) return NextResponse.json({ error: "Couldn't create the prep link." }, { status: 500 });
        const origin = new URL(req.url).origin;
        const link = `${origin}/prepare/${prep.token}`;
        let emailed = false;
        if (details.email) {
          const r = await sendEmail({
            to: details.email,
            subject: "A few details before your Bimz Hair consultation",
            html: emailShell(
              `Hi ${details.fullName?.split(" ")[0] ?? "there"},`,
              `<p>We're looking forward to your consultation. To make the most of our time together, could you share a few details and any photos beforehand?</p>
               <p>It only takes a couple of minutes:</p>
               <p><a href="${link}" style="display:inline-block;background:#1B0E17;color:#fff;text-decoration:none;padding:12px 22px;border-radius:999px;font-family:Arial,sans-serif;font-size:14px;font-weight:bold">Fill in my details</a></p>
               <p style="font-size:13px;color:#9a93a3">Or paste this link: ${link}</p>`,
            ),
          });
          emailed = r.ok && !r.skipped;
        }
        return NextResponse.json({ ok: true, link, emailed, reused: Boolean(open?.[0]) });
      }

      case "set_booking_kind": {
        const bookingId = b.bookingId as string;
        if (!bookingId || typeof b.medical !== "boolean") return NextResponse.json({ error: "Invalid request" }, { status: 400 });
        const { error } = await db.from("bookings").update({ is_medical: b.medical }).eq("id", bookingId);
        if (error) return NextResponse.json({ error: "Couldn't save." }, { status: 500 });
        return NextResponse.json({ ok: true });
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
        const consultationId = (b.consultationId as string) || null;
        const values = specValues(b);
        if (!Object.values(values).some(Boolean)) return NextResponse.json({ error: "Fill in at least one field before saving." }, { status: 400 });
        // One specification per consultation: update the draft if there is one.
        let existingId: string | null = (b.specId as string) || null;
        if (!existingId && consultationId) {
          const { data: bk } = await db.from("bookings").select("specification_id").eq("id", consultationId).maybeSingle();
          existingId = (bk?.specification_id as string) ?? null;
        }
        if (existingId) {
          const { data: cur } = await db.from("specifications").select("id, status").eq("id", existingId).maybeSingle();
          if (cur && cur.status !== "draft") return NextResponse.json({ error: "This specification is already confirmed and can't be edited here." }, { status: 409 });
          if (cur) {
            const { error } = await db.from("specifications").update(values).eq("id", existingId).eq("status", "draft");
            if (error) return NextResponse.json({ error: "Couldn't save the specification." }, { status: 500 });
            return NextResponse.json({ ok: true, specificationId: existingId, updated: true });
          }
        }
        const { data: spec, error } = await db
          .from("specifications")
          .insert({ user_id: (b.userId as string) || null, consultation_id: consultationId, ...values, status: "draft", created_by: staff.id })
          .select("id")
          .maybeSingle();
        if (error || !spec?.id) return NextResponse.json({ error: "Couldn't save the specification." }, { status: 500 });
        if (consultationId) await db.from("bookings").update({ specification_id: spec.id }).eq("id", consultationId);
        return NextResponse.json({ ok: true, specificationId: spec.id, updated: false });
      }

      case "confirm_spec": {
        const specId = b.specId as string;
        const finalPrice = Math.round(Number(b.finalPrice) * 100) / 100;
        if (!specId) return NextResponse.json({ error: "Save the specification first." }, { status: 400 });
        if (!Number.isFinite(finalPrice) || finalPrice <= 0) return NextResponse.json({ error: "Enter the agreed price (more than $0)." }, { status: 400 });
        // Only a draft can be confirmed, so a double click can't create two orders.
        const { data: flipped } = await db
          .from("specifications")
          .update({ status: "confirmed", confirmed_at: new Date().toISOString() })
          .eq("id", specId)
          .eq("status", "draft")
          .select("id");
        if (!flipped?.length) {
          const { data: j } = await db.from("order_journeys").select("id").eq("specification_id", specId).limit(1);
          return NextResponse.json({ error: "This specification is already confirmed.", journeyId: j?.[0]?.id ?? null }, { status: 409 });
        }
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
        const { data: j } = await db.from("order_journeys").select("id, user_id, final_price, consultation_id, shopify_draft_order_id").eq("id", journeyId).maybeSingle();
        if (!j) return NextResponse.json({ error: "Journey not found" }, { status: 404 });
        if (j.shopify_draft_order_id) return NextResponse.json({ error: "An invoice already exists for this order." }, { status: 409 });
        // §12 medical gate: block the invoice for a medical journey until the
        // customer's intake + consent are complete (enforced server-side).
        if (await isMedicalBooking(j.consultation_id as string | null)) {
          const r = await getReadiness(j.user_id as string | null);
          if (!r.ready) return NextResponse.json({ error: `Medical prerequisites incomplete: missing ${r.missing.join(", ")}. The customer must finish these before an invoice can be created.` }, { status: 409 });
        }
        // Account email, or (guests) the email on their consultation booking.
        const contact = await customerContact(db, j.user_id as string | null, j.id);
        const price = Math.round((Number(b.price) || Number(j.final_price) || 0) * 100) / 100;
        if (!(price > 0)) return NextResponse.json({ error: "This order has no agreed price yet." }, { status: 400 });
        const draft = await createCustomDraftOrder({
          email: contact?.email,
          lines: [{ title: (b.title as string) || "Custom wig (consultation-agreed)", price }],
          note: "Bimz custom specification — agreed at consultation.",
        });
        await db.from("order_journeys").update({ shopify_draft_order_id: draft.id.split("/").pop(), stage: "payment" }).eq("id", journeyId);
        // Email the client their secure payment link.
        let emailed = false;
        if (contact?.email && draft.invoiceUrl) {
          const msg = invoiceEmail({ name: contact.firstName, reference: null, price, invoiceUrl: draft.invoiceUrl });
          const r = await sendEmail({ to: contact.email, kind: "order_invoice", ref: { journeyId }, subject: msg.subject, html: msg.html });
          emailed = r.ok && !r.skipped;
        }
        await db.from("events").insert({ type: "invoice.created", user_id: j.user_id ?? null, order_journey_id: j.id, payload: { draft: draft.name, invoiceUrl: draft.invoiceUrl, price, emailed, emailTo: contact?.email ?? null, by: staff.email } });
        return NextResponse.json({ ok: true, invoiceUrl: draft.invoiceUrl, name: draft.name, emailed, emailTo: contact?.email ?? null });
      }

      case "start_production":
      case "mark_made": {
        const r = await advanceOrderProduction(db, b.journeyId as string, action === "start_production" ? "in_production" : "produced", { by: staff.email ?? null, notify: Boolean(b.notify) });
        return r.ok ? NextResponse.json({ ok: true, emailed: r.emailed }) : NextResponse.json({ error: r.error }, { status: r.code });
      }

      case "check_payment": {
        // Ask Shopify whether the invoice was paid (useful before webhooks are live).
        const journeyId = b.journeyId as string;
        const { data: j } = await db.from("order_journeys").select("id, user_id, fulfilment_status, shopify_draft_order_id, price_source").eq("id", journeyId).maybeSingle();
        if (!j?.shopify_draft_order_id) return NextResponse.json({ error: "There's no invoice for this order yet." }, { status: 409 });
        if (j.price_source === "custom_quote") return NextResponse.json({ error: "Custom builds are checked from the build request page." }, { status: 409 });
        const r = await shopifyInvoicePaid(`gid://shopify/DraftOrder/${j.shopify_draft_order_id}`);
        if (!r.paid) return NextResponse.json({ ok: true, paid: false });
        await db.from("order_journeys").update({ shopify_order_id: r.orderId, shopify_order_name: r.orderName }).eq("id", j.id);
        if (j.fulfilment_status === "confirmed") {
          await db.from("order_journeys").update({ stage: "supplier" }).eq("id", j.id);
          await emit("order.created", { userId: j.user_id, orderJourneyId: j.id, payload: { orderId: r.orderId, name: r.orderName, via: "payment_check" } });
        }
        return NextResponse.json({ ok: true, paid: true, orderName: r.orderName });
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
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 502 });
  }
}
