import { INTAKE_GROUPS, type IntakeAnswers as Answers } from "@/lib/intakeFields";

/* Staff view of a client's pre-consultation intake:
   1) acknowledgment strip, 2) "at a glance" summary of the facts that shape
   the visit, 3) grouped answers — lists as tags, yes/no as small labels,
   long answers as readable paragraphs. Hair & scalp answers are flagged as
   shared by choice. */

export type IntakeRecord = {
  id: string;
  created_at: string;
  client_name: string | null;
  data: {
    submittedAt?: string;
    email?: string;
    bookingId?: string | null;
    answers?: Answers;
    acknowledgments?: { privacyNoticeReceived?: boolean; privacyNoticeAcknowledgedAt?: string; healthInfoUse?: boolean | null; accuracy?: boolean };
  };
};

const when = (iso?: string) =>
  iso ? new Date(iso).toLocaleString("en-US", { timeZone: "America/Chicago", month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }) + " CT" : "—";

// Answers that read better as a paragraph than a value.
const LONG = new Set(["hopes", "comfortNote", "hairElse", "sensitivityNote", "avoidAreaDesc", "anythingElse", "wigLiked"]);
// Shown in "At a glance" rather than repeated in the groups.
const GLANCE = ["lookingFor", "hopes", "budget", "wearBy", "wearByDate", "contactMethod", "completedBy"];

function Value({ v }: { v: string | string[] | boolean }) {
  if (typeof v === "boolean") return <span className={`ia-yn${v ? " yes" : ""}`}>{v ? "Yes" : "No"}</span>;
  if (Array.isArray(v)) return <span className="ia-tags">{v.map((x) => <span key={x} className="ia-tag">{x}</span>)}</span>;
  if (/^(Yes|No)$/i.test(v)) return <span className={`ia-yn${/yes/i.test(v) ? " yes" : ""}`}>{v}</span>;
  return <>{v}</>;
}

export default function IntakeAnswers({ rec }: { rec: IntakeRecord }) {
  const a = rec.data.answers ?? {};
  const ack = rec.data.acknowledgments ?? {};
  const has = (k: string) => a[k] !== undefined && a[k] !== "" && !(Array.isArray(a[k]) && !(a[k] as string[]).length);
  const str = (k: string) => (has(k) ? (Array.isArray(a[k]) ? (a[k] as string[]).join(", ") : String(a[k])) : null);

  const helper = a.completedBy === "helper";
  const glance = [
    { k: "Looking for", v: str("lookingFor") },
    { k: "Budget", v: a.budgetDiscuss === true ? "Prefers to discuss" : str("budget") },
    { k: "Needs it by", v: [str("wearBy"), str("wearByDate")].filter(Boolean).join(" · ") || null },
    { k: "Contact by", v: [str("contactMethod"), str("mobile")].filter(Boolean).join(" · ") || null },
    { k: "Filled in by", v: helper ? `${str("helperName") ?? "A helper"}${has("helperRelationship") ? ` (${str("helperRelationship")})` : ""}` : "The client" },
    { k: "Head size", v: a.measureAtVisit === true ? "Measure at the visit" : str("headMeasurement") },
  ].filter((x) => x.v);

  return (
    <div className="ia">
      <ul className="ia-acks" aria-label="Acknowledgments">
        <li className="ok"><span aria-hidden="true">✓</span><b>Sent</b><small>{when(rec.data.submittedAt ?? rec.created_at)}</small></li>
        <li className={ack.privacyNoticeReceived ? "ok" : "no"}><span aria-hidden="true">{ack.privacyNoticeReceived ? "✓" : "!"}</span><b>Privacy notice</b><small>{ack.privacyNoticeReceived ? `Given & acknowledged · ${when(ack.privacyNoticeAcknowledgedAt)}` : "Not acknowledged"}</small></li>
        <li className={ack.healthInfoUse === false ? "no" : "ok"}><span aria-hidden="true">{ack.healthInfoUse === false ? "!" : "✓"}</span><b>Health info use</b><small>{ack.healthInfoUse === true ? "Agreed" : ack.healthInfoUse === false ? "Not agreed" : "No health answers shared"}</small></li>
        <li className={ack.accuracy ? "ok" : "no"}><span aria-hidden="true">{ack.accuracy ? "✓" : "!"}</span><b>Accuracy</b><small>{ack.accuracy ? "Confirmed" : "Not confirmed"}</small></li>
      </ul>

      {glance.length || has("hopes") ? (
        <section className="ia-glance" aria-label="At a glance">
          <h3>At a glance</h3>
          {glance.length ? (
            <dl>
              {glance.map((g) => <div key={g.k}><dt>{g.k}</dt><dd>{g.v}</dd></div>)}
            </dl>
          ) : null}
          {has("hopes") ? <blockquote className="ia-quote"><span>Hopes for the visit</span>“{str("hopes")}”</blockquote> : null}
        </section>
      ) : null}

      <div className="ia-groups">
        {INTAKE_GROUPS.map((g) => {
          const rows = g.fields.filter(([k]) => has(k) && !GLANCE.includes(k));
          if (!rows.length) return null;
          const sensitive = g.title.startsWith("Hair & scalp");
          const short = rows.filter(([k]) => !LONG.has(k));
          const long = rows.filter(([k]) => LONG.has(k));
          return (
            <section key={g.title} className={`ia-group${sensitive ? " sensitive" : ""}`} aria-label={g.title}>
              <header>
                <h3>{g.title.replace(" (shared by choice)", "")}</h3>
                <span>{rows.length} answer{rows.length === 1 ? "" : "s"}</span>
              </header>
              {sensitive ? <p className="ia-note">Shared by choice. Handle privately and use only to fit and care for their piece.</p> : null}
              {short.length ? (
                <dl className="ia-rows">
                  {short.map(([k, label]) => (
                    <div key={k}><dt>{label}</dt><dd><Value v={a[k]} /></dd></div>
                  ))}
                </dl>
              ) : null}
              {long.map(([k, label]) => (
                <div key={k} className="ia-long"><span>{label}</span><p>{String(a[k])}</p></div>
              ))}
            </section>
          );
        })}
      </div>
    </div>
  );
}
