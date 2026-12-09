/* Staff: a client's documents. Requirement tiles first (what's signed,
   what's missing), then each signed document as a card that opens to its
   contents, laid out for that document type. Server-rendered. */

export type ConsentRow = {
  id: string;
  type: string;
  signed_name: string;
  on_behalf: string | null;
  signed_at: string;
  payload: Record<string, unknown> | null;
};

const DOCS: Record<string, { title: string; short: string }> = {
  consult_fitting: { title: "Consultation & Fitting Consent", short: "Consultation consent" },
  cranial_prosthesis: { title: "Cranial Prosthesis Service Consent", short: "Cranial consent" },
  photo: { title: "Photography, Video & Media Consent", short: "Photo consent" },
  billing: { title: "Insurance Billing & Financial Responsibility", short: "Insurance billing" },
  disclosure: { title: "Health Information Disclosure Authorization", short: "Disclosure" },
  rep_authority: { title: "Representative authority", short: "Representative" },
};

export const REQUIRED_FOR_MEDICAL = ["consult_fitting", "cranial_prosthesis"];

const when = (iso: string) => new Date(iso).toLocaleString("en-US", { timeZone: "America/Chicago", month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }) + " CT";
const day = (iso: string) => new Date(iso).toLocaleDateString("en-US", { timeZone: "America/Chicago", month: "short", day: "numeric" });
const human = (k: string) => k.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase());
const list = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x) => typeof x === "string" && x) : typeof v === "string" && v ? [v] : []);

function Tags({ items, empty = "None" }: { items: string[]; empty?: string }) {
  return items.length ? <span className="ia-tags">{items.map((x) => <span key={x} className="ia-tag">{x}</span>)}</span> : <span className="cp-none">{empty}</span>;
}
function YN({ v, yes = "Yes", no = "No" }: { v: unknown; yes?: string; no?: string }) {
  if (v == null || v === "") return <span className="cp-none">—</span>;
  const on = v === true || /^yes|^allow|^permit/i.test(String(v));
  return <span className={`ia-yn${on ? " yes" : ""}`}>{typeof v === "boolean" ? (v ? yes : no) : String(v)}</span>;
}
function Rows({ rows }: { rows: [string, React.ReactNode][] }) {
  return (
    <dl className="ia-rows">
      {rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
    </dl>
  );
}

/** Document contents, laid out per type (with a tidy fallback). */
function Contents({ type, p }: { type: string; p: Record<string, unknown> }) {
  switch (type) {
    case "billing":
      return <Rows rows={[
        ["Type of plan", (p.planType as string) || "—"],
        ["Plan name", (p.planName as string) || "—"],
        ["Member ID", <span key="m" className="adm-mono">{(p.memberId as string) || "—"}</span>],
        ["Group number", (p.groupNo as string) || "—"],
        ["Date of birth", (p.dob as string) || "—"],
        ["Financial responsibility", <YN key="f" v={p.financialResponsibilityAccepted} yes="Accepted" />],
      ]} />;
    case "disclosure":
      return <Rows rows={[
        ["May share", <Tags key="t" items={list(p.may)} />],
        ["Shared with", (p.who as string) || "—"],
        ["Purpose", (p.purpose as string) || "—"],
        ["Sent by", (p.how as string) || "—"],
        ["Expires", (p.expires as string) || "12 months after signing"],
      ]} />;
    case "cranial_prosthesis":
      return <Rows rows={[
        ["Discussed", <Tags key="d" items={list(p.discussed)} />],
        ["Consents to", <Tags key="c" items={list(p.consents)} />],
        ["Attachment methods approved", <Tags key="a" items={list(p.attachments)} empty="None approved yet" />],
        ["Understands they may decline", <YN key="m" v={p.mayDecline} />],
        ["Agrees to care instructions", <YN key="g" v={p.careAgree} />],
        ...(p.representativeRelationship ? [["Representative", String(p.representativeRelationship)] as [string, React.ReactNode]] : []),
      ]} />;
    case "photo":
      return <Rows rows={[
        ["Photos / video permitted", <YN key="p" v={p.permit} />],
        ["May record", <Tags key="r" items={list(p.record)} />],
        ["Approved uses", <Tags key="u" items={list(p.approvedUses)} empty="None" />],
        ["Show face", <YN key="f" v={p.face} />],
        ["Use voice", <YN key="v" v={p.voice} />],
        ["Use name", <YN key="n" v={p.name} />],
        ["Mention diagnosis", <YN key="dg" v={p.diagnosis} />],
        ...(p.exclusions ? [["Exclusions", String(p.exclusions)] as [string, React.ReactNode]] : []),
        ["Expires", [p.expiry, p.expiryDetail].filter(Boolean).join(" · ") || "—"],
        ["Contact before a new campaign", <YN key="c" v={p.contactBeforeNewCampaign} />],
      ]} />;
    case "consult_fitting":
      return <Rows rows={[
        ["Signed by a representative", <YN key="r" v={p.repAuthority} />],
        ["Client is a minor", <YN key="m" v={p.isMinor} />],
      ]} />;
    default: {
      const entries = Object.entries(p).filter(([, v]) => v !== null && v !== "" && !(Array.isArray(v) && !v.length));
      if (!entries.length) return <p className="cp-none">No additional details.</p>;
      return <Rows rows={entries.map(([k, v]) => [human(k), Array.isArray(v) ? <Tags key={k} items={list(v)} /> : typeof v === "boolean" ? <YN key={k} v={v} /> : String(v)])} />;
    }
  }
}

export default function ConsentsPanel({ rows, intakeReceived, medical }: { rows: ConsentRow[]; intakeReceived: boolean; medical: boolean }) {
  const latest = (t: string) => rows.find((r) => r.type === t);
  const tiles = [
    { key: "intake", label: "Pre-consultation intake", need: "Required", signedAt: intakeReceived ? "received" : null },
    { key: "consult_fitting", label: DOCS.consult_fitting.short, need: "Required", signedAt: latest("consult_fitting")?.signed_at ?? null },
    ...(medical ? [{ key: "cranial_prosthesis", label: DOCS.cranial_prosthesis.short, need: "Required · medical", signedAt: latest("cranial_prosthesis")?.signed_at ?? null }] : []),
    { key: "photo", label: DOCS.photo.short, need: "Optional", signedAt: latest("photo")?.signed_at ?? null },
    { key: "billing", label: DOCS.billing.short, need: "If billing a plan", signedAt: latest("billing")?.signed_at ?? null },
    ...(latest("disclosure") ? [{ key: "disclosure", label: DOCS.disclosure.short, need: "Optional", signedAt: latest("disclosure")!.signed_at }] : []),
  ];
  const missingRequired = tiles.filter((t) => t.need.startsWith("Required") && !t.signedAt);

  return (
    <div className="adm-card cp">
      <header className="cp-head">
        <h2>Forms &amp; consents</h2>
        <span className={`cp-state${missingRequired.length ? " warn" : " ok"}`}>
          {missingRequired.length ? `${missingRequired.length} required ${missingRequired.length === 1 ? "document" : "documents"} missing` : "Everything required is in place"}
        </span>
      </header>

      <ul className="cp-tiles" aria-label="Document status">
        {tiles.map((t) => (
          <li key={t.key} className={t.signedAt ? "ok" : t.need.startsWith("Required") ? "missing" : "idle"}>
            <span className="cp-dot" aria-hidden="true">{t.signedAt ? "✓" : t.need.startsWith("Required") ? "!" : "–"}</span>
            <b>{t.label}</b>
            <small>{t.need}</small>
            <em>{t.signedAt ? (t.signedAt === "received" ? "Received" : `Signed ${day(t.signedAt)}`) : t.need.startsWith("Required") ? "Missing" : "Not signed"}</em>
          </li>
        ))}
      </ul>

      <h3 className="cp-sub">Signed documents <span>{rows.length}</span></h3>
      {rows.length === 0 ? (
        <p className="adm-empty">Nothing signed yet. Documents appear here as soon as the client signs them.</p>
      ) : (
        <div className="cp-docs">
          {rows.map((r) => {
            const p = { ...(r.payload ?? {}) };
            delete (p as Record<string, unknown>).email;
            return (
              <details key={r.id} className="cp-doc">
                <summary>
                  <span className="cp-doc-main">
                    <b>{DOCS[r.type]?.title ?? human(r.type)}</b>
                    <small>Signed by <strong>{r.signed_name}</strong>{r.on_behalf ? <> on behalf of the client ({r.on_behalf})</> : null}</small>
                  </span>
                  <span className="cp-doc-when">{when(r.signed_at)}</span>
                  <span className="cp-doc-open" aria-hidden="true">View</span>
                </summary>
                <div className="cp-doc-body"><Contents type={r.type} p={p} /></div>
              </details>
            );
          })}
        </div>
      )}
    </div>
  );
}
