import Link from "next/link";
import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { signUploadPaths } from "@/lib/supabase/storage";
import ConsultationDetail from "@/components/admin/ConsultationDetail";
import StatusControl from "@/components/admin/StatusControl";
import DetailTabs from "@/components/admin/DetailTabs";
import IntakeAnswers from "@/components/admin/IntakeAnswers";
import ConsentsPanel from "@/components/admin/ConsentsPanel";
import KindSwitch from "@/components/admin/KindSwitch";
import { clientForms } from "@/lib/admin/consultationData";
import { requireStaff } from "@/lib/requireStaff";

export const dynamic = "force-dynamic";
const TZ = "America/Chicago";

type Details = {
  fullName?: string; email?: string; mobile?: string; note?: string; purpose?: string;
  aftercare?: { need?: string | null; piece?: string | null } | null; rescheduledFrom?: string | null;
};

export default async function ConsultationPage({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff();
  const { id } = await params;
  const db = createAdminClient();
  const { data: bk } = await db.from("bookings").select("*").eq("id", id).maybeSingle();
  if (!bk) notFound();

  const details = (bk.details as Details) ?? {};
  const aftercare = details.purpose === "aftercare";
  const email = details.email ?? null;

  const [{ data: cfg }, { data: spec }, { data: prep }, forms, history] = await Promise.all([
    bk.configuration_id ? db.from("configurations").select("*").eq("id", bk.configuration_id).maybeSingle() : Promise.resolve({ data: null }),
    bk.specification_id ? db.from("specifications").select("*").eq("id", bk.specification_id).maybeSingle() : Promise.resolve({ data: null }),
    db.from("consultation_prep").select("responses, images, status, submitted_at").eq("booking_id", id).order("submitted_at", { ascending: false, nullsFirst: false }).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    clientForms({ bookingId: bk.id, userId: bk.user_id, email }),
    (async () => {
      const seen = new Map<string, { id: string; status: string; appointment_when: string | null; appointment_type: string | null; created_at: string }>();
      const cols = "id, status, appointment_when, appointment_type, created_at";
      if (bk.user_id) {
        const { data } = await db.from("bookings").select(cols).eq("user_id", bk.user_id).neq("id", bk.id).order("created_at", { ascending: false }).limit(10);
        for (const r of data ?? []) seen.set(r.id, r);
      }
      if (email) {
        const { data } = await db.from("bookings").select(cols).ilike("details->>email", email.toLowerCase().replace(/[\\%_]/g, (c) => `\\${c}`)).neq("id", bk.id).order("created_at", { ascending: false }).limit(10);
        for (const r of data ?? []) seen.set(r.id, r);
      }
      return [...seen.values()].sort((a, b) => b.created_at.localeCompare(a.created_at));
    })(),
  ]);
  const { intake, consents } = forms;
  const { data: specJourney } = spec?.id ? await db.from("order_journeys").select("id").eq("specification_id", spec.id).limit(1) : { data: null };
  const prepResponses = (prep?.responses as Record<string, string> | null) ?? null;
  const prepImages = Array.isArray(prep?.images) ? await signUploadPaths(prep!.images as string[]) : [];

  const when = bk.slot_start
    ? new Date(bk.slot_start).toLocaleString("en-US", { timeZone: TZ, weekday: "long", month: "long", day: "numeric", hour: "numeric", minute: "2-digit" }) + " CT"
    : bk.appointment_when ?? "Time to be confirmed";
  const video = /virtual|online|video/i.test(bk.appointment_type || "");
  const hasConsent = (t: string) => consents.some((c) => c.type === t);
  const checklist = aftercare
    ? [
        { label: "Visit booked", ok: true },
        { label: "Confirmed with the client", ok: ["confirmed", "completed"].includes(bk.status) },
      ]
    : [
        { label: "Pre-consultation intake", ok: Boolean(intake) },
        { label: "Consultation & fitting consent", ok: hasConsent("consult_fitting") },
        ...(bk.is_medical ? [{ label: "Cranial prosthesis consent", ok: hasConsent("cranial_prosthesis") }] : []),
        { label: "Prep details from the client", ok: prep?.status === "submitted" },
        { label: "Consultation brief", ok: Boolean((bk.brief as { summary?: string } | null)?.summary) },
      ];
  const done = checklist.filter((c) => c.ok).length;
  const phoneDigits = (details.mobile || "").replace(/\D/g, "");

  const overview = (
    <div className="adm-dgrid">
      <div className="adm-card">
        <h2>Appointment</h2>
        <dl className="adm-kv">
          <dt>When</dt><dd>{when}</dd>
          <dt>Where</dt><dd>{video ? "Video call" : (bk.appointment_type || "Frisco studio")}</dd>
          <dt>Type</dt><dd>{aftercare ? "Aftercare visit" : <><KindSwitch bookingId={bk.id} medical={Boolean(bk.is_medical)} />{bk.is_custom ? " · custom build" : ""}<small className="adm-kind-hint">{bk.is_medical ? "Medical: intake, consultation consent and cranial consent are required." : "Fashion: intake and consultation consent are required."}</small></>}</dd>
          <dt>Booked</dt><dd>{new Date(bk.created_at).toLocaleString("en-US", { timeZone: TZ, dateStyle: "medium", timeStyle: "short" })} CT</dd>
          {details.rescheduledFrom ? (<><dt>Rescheduled</dt><dd>Moved from an earlier booking by the client</dd></>) : null}
          {bk.product_handle ? (<><dt>Piece of interest</dt><dd><Link className="adm-link" href={`/product/${bk.product_handle}`} target="_blank">{bk.product_handle}</Link></dd></>) : null}
        </dl>
      </div>
      {aftercare ? (
        <div className="adm-card">
          <h2>Aftercare request</h2>
          <dl className="adm-kv">
            <dt>Help with</dt><dd>{details.aftercare?.need ?? "Not specified"}</dd>
            <dt>Piece (order)</dt><dd>{details.aftercare?.piece ?? "—"}</dd>
          </dl>
        </div>
      ) : null}
      <div className="adm-card">
        <h2>What they&apos;re looking for</h2>
        {cfg || details.note ? (
          <dl className="adm-kv">
            {cfg ? (["journey_type", "size", "texture", "colour", "length", "notes"] as const).map((k) =>
              (cfg as Record<string, string | null>)[k] ? (
                <div key={k} style={{ display: "contents" }}><dt style={{ textTransform: "capitalize" }}>{k.replace("_", " ")}</dt><dd>{(cfg as Record<string, string>)[k]}</dd></div>
              ) : null,
            ) : null}
            {details.note ? (<><dt>Note from the client</dt><dd>{details.note}</dd></>) : null}
          </dl>
        ) : <p className="adm-empty">Nothing shared yet — the intake and prep form will fill this in.</p>}
      </div>
    </div>
  );

  const prepTab = (
    <div className="adm-dgrid">
      <div className="adm-card">
        <h2>Pre-consultation intake {intake ? <small>received</small> : <small>not received</small>}</h2>
        {intake ? <IntakeAnswers rec={intake} /> : <p className="adm-empty">The client hasn&apos;t sent their intake yet.</p>}
      </div>
      <div className="adm-card">
        <h2>Prep details {prep ? (prep.status === "submitted" ? <small>submitted</small> : <small>awaiting the client</small>) : <small>not requested</small>}</h2>
        {prepResponses ? (
          <dl className="adm-kv">
            {Object.entries(prepResponses).filter(([k, v]) => k !== "images" && v).map(([k, v]) => (
              <div key={k} style={{ display: "contents" }}><dt style={{ textTransform: "capitalize" }}>{k.replace(/([A-Z])/g, " $1")}</dt><dd>{String(v)}</dd></div>
            ))}
          </dl>
        ) : <p className="adm-empty">{prep ? "Not submitted yet." : "Use “Email prep form to customer” in the Brief &amp; specification tab to ask the client for photos and details."}</p>}
        {prepImages.length ? (
          <div className="prep-thumbs" style={{ marginTop: 12 }}>
            {prepImages.map((src, i) => <a key={i} href={src} target="_blank" rel="noreferrer"><img src={src} alt={`Prep photo ${i + 1}`} /></a>)}
          </div>
        ) : null}
      </div>
    </div>
  );

  return (
    <div className="adm-page adm-cpage">
      <div className="adm-tabs"><Link href="/admin/consultations">← Consultations</Link></div>

      <header className="adm-chead">
        <div className="adm-chead-main">
          <div className="adm-chead-tags">
            {aftercare ? <span className="adm-pill pill-aftercare">Aftercare visit</span> : bk.is_medical ? <span className="adm-pill pill-medical">Medical</span> : <span className="adm-pill pill-fashion">Fashion</span>}
            <span className="adm-pill">{video ? "Video" : "Studio"}</span>
            {bk.user_id ? <span className="adm-pill">Account</span> : <span className="adm-pill prio-normal">Guest</span>}
          </div>
          <h1>{details.fullName ?? "Client"}</h1>
          <p>{when}</p>
        </div>
        <div className="adm-chead-contact">
          {email ? <a className="adm-btn ghost" href={`mailto:${email}`}>Email</a> : null}
          {phoneDigits ? <a className="adm-btn ghost" href={`tel:+${phoneDigits.length === 10 ? "1" + phoneDigits : phoneDigits}`}>Call</a> : null}
          {phoneDigits ? <a className="adm-btn ghost" href={`https://wa.me/${phoneDigits.length === 10 ? "1" + phoneDigits : phoneDigits}`} target="_blank" rel="noreferrer">WhatsApp</a> : null}
        </div>
      </header>

      <div className="adm-card adm-cstatusbar">
        <StatusControl id={bk.id} track={aftercare ? "aftercare" : "consultation"} status={bk.status ?? "requested"} clientName={details.fullName ?? "the client"} clientEmail={email} />
      </div>

      <div className="adm-clayout">
        <div className="adm-cmaincol">
          <DetailTabs
            tabs={[
              { key: "overview", label: "Overview", content: overview },
              ...(aftercare ? [] : [{ key: "prep", label: "Intake & prep", badge: intake ? null : "!", content: prepTab }]),
              { key: "forms", label: "Forms & consents", badge: String(consents.length), content: <ConsentsPanel rows={consents} intakeReceived={Boolean(intake)} medical={Boolean(bk.is_medical)} /> },
              ...(aftercare ? [] : [{
                key: "spec",
                label: "Brief & specification",
                content: (
                  <ConsultationDetail
                    bookingId={bk.id}
                    userId={bk.user_id}
                    brief={(bk.brief as { summary?: string; requested?: string[]; missingInfo?: string[]; questionsToConfirm?: string[] }) ?? null}
                    spec={(spec as Record<string, string | null> & { id: string; status: string }) ?? null}
                    journeyId={specJourney?.[0]?.id ?? null}
                    sources={{ design: Boolean(cfg), intake: Boolean(intake), prep: prep?.status === "submitted", prepSent: Boolean(prep) }}
                  />
                ),
              }]),
            ]}
          />
        </div>

        <aside className="adm-cside">
          <div className="adm-card">
            <h2>Client</h2>
            <dl className="adm-kv adm-kv-stack">
              <dt>Email</dt><dd>{email ?? "—"}</dd>
              <dt>Mobile</dt><dd>{details.mobile ?? "—"}</dd>
              <dt>Account</dt><dd>{bk.user_id ? "Signed-in client" : "Guest booking"}</dd>
            </dl>
          </div>
          <div className="adm-card">
            <h2>Readiness <small>{done}/{checklist.length}</small></h2>
            <ul className="adm-checklist">
              {checklist.map((c) => <li key={c.label} className={c.ok ? "ok" : undefined}><span aria-hidden="true">{c.ok ? "✓" : "○"}</span>{c.label}</li>)}
            </ul>
          </div>
          <div className="adm-card">
            <h2>Shortcuts</h2>
            <div className="adm-cshort">
              <Link href={`/admin/pipeline?track=${aftercare ? "aftercare" : "consultation"}`}>Open in pipeline →</Link>
              {!aftercare ? <Link href="#spec">Brief &amp; specification →</Link> : null}
              <Link href="/admin/forms/intakes">All intakes →</Link>
            </div>
          </div>
          <div className="adm-card">
            <h2>Other appointments <small>{history.length}</small></h2>
            {history.length ? (
              <ul className="adm-chistory">
                {history.map((h) => (
                  <li key={h.id}>
                    <Link href={`/admin/consultations/${h.id}`}>
                      <b>{h.appointment_when ?? "TBC"}</b>
                      <small>{(h.appointment_type || "—").replace(/^Aftercare visit · /, "Aftercare · ")}</small>
                    </Link>
                    <span className={`adm-pill adm-cstatus st-${h.status}`}>{h.status.replace("_", " ")}</span>
                  </li>
                ))}
              </ul>
            ) : <p className="adm-empty">This is their only appointment.</p>}
          </div>
        </aside>
      </div>
    </div>
  );
}
