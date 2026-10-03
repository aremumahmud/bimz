import Link from "next/link";
import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { signUploadPaths } from "@/lib/supabase/storage";
import ConsultationDetail from "@/components/admin/ConsultationDetail";
import BookingStatus from "@/components/admin/BookingStatus";

export const dynamic = "force-dynamic";

export default async function ConsultationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = createAdminClient();
  const { data: bk } = await db.from("bookings").select("*").eq("id", id).maybeSingle();
  if (!bk) notFound();

  const [{ data: cfg }, { data: spec }, { data: prep }] = await Promise.all([
    bk.configuration_id ? db.from("configurations").select("*").eq("id", bk.configuration_id).maybeSingle() : Promise.resolve({ data: null }),
    bk.specification_id ? db.from("specifications").select("*").eq("id", bk.specification_id).maybeSingle() : Promise.resolve({ data: null }),
    db.from("consultation_prep").select("responses, images, status, submitted_at").eq("booking_id", id).maybeSingle(),
  ]);

  const details = (bk.details as { fullName?: string; email?: string; mobile?: string }) ?? {};
  const prepResponses = (prep?.responses as Record<string, string> | null) ?? null;
  const prepImages = Array.isArray(prep?.images) ? await signUploadPaths(prep!.images as string[]) : [];

  return (
    <div className="adm-page">
      <div className="adm-tabs"><Link href="/admin/consultations">← Consultations</Link></div>
      <header className="adm-head">
        <h1>{details.fullName ?? "Customer"}</h1>
        <p>{bk.appointment_when ?? "TBC"} · {bk.appointment_type ?? "—"} · {bk.is_medical ? "Medical" : bk.is_custom ? "Custom build" : "Fashion"}</p>
      </header>

      <BookingStatus bookingId={bk.id} status={bk.status ?? "requested"} />

      <div className="adm-card">
        <h2>Customer &amp; preferences</h2>
        <dl className="adm-kv">
          <dt>Email</dt><dd>{details.email ?? "—"}</dd>
          <dt>Mobile</dt><dd>{details.mobile ?? "—"}</dd>
          {cfg ? (["journey_type", "size", "texture", "colour", "length", "notes"] as const).map((k) =>
            (cfg as Record<string, string | null>)[k] ? (
              <><dt key={k} style={{ textTransform: "capitalize" }}>{k.replace("_", " ")}</dt><dd>{(cfg as Record<string, string>)[k]}</dd></>
            ) : null,
          ) : null}
        </dl>
      </div>

      {prep ? (
        <div className="adm-card">
          <h2>Pre-consultation details {prep.status === "submitted" ? <small>(submitted)</small> : <small>(awaiting customer)</small>}</h2>
          {prepResponses ? (
            <dl className="adm-kv">
              {Object.entries(prepResponses)
                .filter(([k, v]) => k !== "images" && v)
                .map(([k, v]) => (
                  <><dt key={k} style={{ textTransform: "capitalize" }}>{k.replace(/([A-Z])/g, " $1")}</dt><dd>{String(v)}</dd></>
                ))}
            </dl>
          ) : <p className="adm-empty">Not submitted yet.</p>}
          {prepImages.length ? (
            <div className="prep-thumbs" style={{ marginTop: 12 }}>
              {prepImages.map((src, i) => <a key={i} href={src} target="_blank" rel="noreferrer"><img src={src} alt={`Prep photo ${i + 1}`} /></a>)}
            </div>
          ) : null}
        </div>
      ) : null}

      <ConsultationDetail
        bookingId={bk.id}
        userId={bk.user_id}
        brief={(bk.brief as { summary?: string; requested?: string[]; missingInfo?: string[]; questionsToConfirm?: string[] }) ?? null}
        spec={(spec as Record<string, string | null> & { id: string; status: string }) ?? null}
      />
    </div>
  );
}
