import Link from "next/link";
import { createAdminClient } from "@/lib/supabase/admin";
import Pager from "@/components/admin/Pager";
import { readinessFor, type Readiness } from "@/lib/admin/consultationData";
import { stageInfo } from "@/lib/buildRequestStatus";
import { stripTags } from "@/lib/text";
import { questionsOf, type HistoryItem } from "@/lib/buildQuote";
import { requireStaff } from "@/lib/requireStaff";

export const dynamic = "force-dynamic";
const PAGE_SIZE = 30;
const TZ = "America/Chicago";
const dayKey = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: TZ });

/* Three separate workflows, one page: consultations, aftercare visits and
   custom-build estimate requests — each with its own figures, filters and list.
   ?view=consultations | aftercare | builds */

const VIEWS = [
  { key: "consultations", label: "Consultations" },
  { key: "aftercare", label: "Aftercare visits" },
  { key: "builds", label: "Custom builds" },
] as const;
type View = (typeof VIEWS)[number]["key"];

const BOOKING_STATUSES = [
  { key: "all", label: "All" },
  { key: "requested", label: "Requested" },
  { key: "confirmed", label: "Confirmed" },
  { key: "completed", label: "Completed" },
  { key: "no_show", label: "No-show" },
  { key: "cancelled", label: "Cancelled" },
];
const BUILD_STATUSES = [
  { key: "all", label: "All" },
  { key: "new", label: "Received" },
  { key: "reviewing", label: "In review" },
  { key: "quote_sent", label: "Quote sent" },
  { key: "accepted", label: "Accepted" },
  { key: "invoiced", label: "Invoiced" },
  { key: "paid", label: "Paid" },
  { key: "in_production", label: "In production" },
  { key: "produced", label: "Made" },
  { key: "declined", label: "Not going ahead" },
];
const FOCUS = [
  { key: "all", label: "All" },
  { key: "medical", label: "Medical" },
  { key: "fashion", label: "Fashion" },
];

type Booking = {
  id: string; appointment_type: string | null; appointment_when: string | null; slot_start: string | null;
  is_medical: boolean; is_custom: boolean; status: string; user_id: string | null; created_at: string;
  details: { fullName?: string; email?: string; purpose?: string; aftercare?: { need?: string | null; piece?: string | null } | null } | null;
  brief: { summary?: string } | null;
};
type Build = {
  id: string; created_at: string; client_name: string | null;
  data: { status?: string; summary?: string; reference?: string; category?: string; proposedName?: string | null; proposedNameStatus?: string | null; contact?: { email?: string; name?: string }; history?: HistoryItem[] };
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Q = any;
const AFTERCARE = "details->>purpose";
const notAftercare = (x: Q) => x.or(`${AFTERCARE}.is.null,${AFTERCARE}.neq.aftercare`);

export default async function ConsultationsPage({ searchParams }: { searchParams: Promise<{ view?: string; status?: string; focus?: string; q?: string; page?: string }> }) {
  await requireStaff();
  const db = createAdminClient();
  const sp = await searchParams;
  const view: View = VIEWS.some((v) => v.key === sp.view) ? (sp.view as View) : "consultations";
  const statuses = view === "builds" ? BUILD_STATUSES : view === "aftercare" ? BOOKING_STATUSES.filter((s) => s.key !== "no_show") : BOOKING_STATUSES;
  const status = statuses.some((s) => s.key === sp.status) ? sp.status! : "all";
  const focus = view === "consultations" && FOCUS.some((f) => f.key === sp.focus) ? sp.focus! : "all";
  const qRaw = (sp.q || "").trim().slice(0, 80);
  const q = qRaw.replace(/[^\p{L}\p{N}@.\-_' ]/gu, "");
  const page = Math.max(1, Number(sp.page) || 1);
  const nowIso = new Date().toISOString();

  const link = (over: Record<string, string | undefined>) => {
    const v = { view, status, focus, q: qRaw, ...over };
    const p = new URLSearchParams();
    if (v.view && v.view !== "consultations") p.set("view", v.view);
    if (v.status && v.status !== "all") p.set("status", v.status);
    if (v.focus && v.focus !== "all") p.set("focus", v.focus);
    if (v.q) p.set("q", v.q);
    const s = p.toString();
    return `/admin/consultations${s ? `?${s}` : ""}`;
  };

  // Open counts for the view tabs.
  const [{ count: openConsults }, { count: openAftercare }, { data: buildRows }] = await Promise.all([
    notAftercare(db.from("bookings").select("id", { count: "exact", head: true }).in("status", ["requested", "confirmed"])),
    db.from("bookings").select("id", { count: "exact", head: true }).eq(AFTERCARE, "aftercare").in("status", ["requested", "confirmed"]),
    db.from("form_submissions").select("data->>status").eq("type", "builder_request").limit(1000),
  ]);
  const buildStatusOf = (s: unknown) => (typeof s === "string" && s ? s : "new");
  const buildStatusList = ((buildRows ?? []) as { status?: string }[]).map((r) => buildStatusOf(r.status));
  const openBuilds = buildStatusList.filter((s) => !["produced", "declined"].includes(s)).length;
  const tabCount: Record<View, number> = { consultations: openConsults ?? 0, aftercare: openAftercare ?? 0, builds: openBuilds };

  return (
    <div className="adm-page">
      <header className="adm-head adm-head-row">
        <div>
          <h1>Consultations</h1>
          <p>Consultations, aftercare visits and custom-build requests — each tracked on its own.</p>
        </div>
        <Link href={`/admin/pipeline?track=${view === "builds" ? "build" : view === "aftercare" ? "aftercare" : "consultation"}`} className="adm-btn ghost">Open in pipeline</Link>
      </header>

      <nav className="adm-cviews" aria-label="Workflows">
        {VIEWS.map((v) => (
          <Link key={v.key} href={link({ view: v.key, status: "all", focus: "all", q: "" })} className={view === v.key ? "on" : undefined} aria-current={view === v.key ? "page" : undefined}>
            {v.label} <span>{tabCount[v.key]} open</span>
          </Link>
        ))}
      </nav>

      {view === "builds" ? (
        <BuildsView db={db} status={status} q={q} qRaw={qRaw} page={page} link={link} statusList={buildStatusList} />
      ) : (
        <BookingsView db={db} view={view} status={status} focus={focus} q={q} qRaw={qRaw} page={page} link={link} nowIso={nowIso} statuses={statuses} />
      )}
    </div>
  );
}

/* ---------------- consultations + aftercare (bookings) ---------------- */
async function BookingsView({ db, view, status, focus, q, qRaw, page, link, nowIso, statuses }: {
  db: ReturnType<typeof createAdminClient>; view: "consultations" | "aftercare"; status: string; focus: string; q: string; qRaw: string; page: number;
  link: (o: Record<string, string | undefined>) => string; nowIso: string; statuses: { key: string; label: string }[];
}) {
  const aftercare = view === "aftercare";
  const scope = (x: Q) => (aftercare ? x.eq(AFTERCARE, "aftercare") : notAftercare(x));
  const filters = (x: Q, withStatus: boolean) => {
    let y = scope(x);
    if (withStatus && status !== "all") y = y.eq("status", status);
    if (focus === "medical") y = y.eq("is_medical", true);
    if (focus === "fashion") y = y.eq("is_medical", false);
    if (q) y = y.or(`details->>fullName.ilike.*${q}*,details->>email.ilike.*${q}*`);
    return y;
  };

  const { data, count } = await filters(
    db.from("bookings").select("id, appointment_type, appointment_when, slot_start, is_medical, is_custom, status, user_id, details, brief, created_at", { count: "exact" }),
    true,
  ).order("created_at", { ascending: false }).range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  const rows = (data ?? []) as Booking[];
  const totalPages = Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE));

  const counts = Object.fromEntries(
    await Promise.all(
      statuses.map(async (s) => {
        let cq = filters(db.from("bookings").select("id", { count: "exact", head: true }), false);
        if (s.key !== "all") cq = cq.eq("status", s.key);
        const { count: c } = await cq;
        return [s.key, c ?? 0] as const;
      }),
    ),
  ) as Record<string, number>;

  const monthStart = new Date(); monthStart.setDate(1); monthStart.setHours(0, 0, 0, 0);
  const [{ count: needConfirm }, { data: upcoming }, { count: extra }] = await Promise.all([
    scope(db.from("bookings").select("id", { count: "exact", head: true })).eq("status", "requested"),
    scope(db.from("bookings").select("slot_start")).eq("status", "confirmed").gte("slot_start", nowIso).limit(500),
    aftercare
      ? scope(db.from("bookings").select("id", { count: "exact", head: true })).eq("status", "completed").gte("created_at", monthStart.toISOString())
      : notAftercare(db.from("bookings").select("id", { count: "exact", head: true })).eq("is_medical", true).in("status", ["requested", "confirmed"]),
  ]);
  const today = dayKey(new Date());
  const todayCount = (upcoming ?? []).filter((r: { slot_start: string | null }) => r.slot_start && dayKey(new Date(r.slot_start)) === today).length;

  const ready = aftercare ? new Map<string, Readiness>() : await readinessFor(rows.map((r) => ({ id: r.id, user_id: r.user_id, email: r.details?.email ?? null })));
  const isUpcoming = (r: Booking) => r.status === "confirmed" && (!r.slot_start || r.slot_start >= nowIso);
  const groups = [
    { title: "Needs confirmation", rows: rows.filter((r) => r.status === "requested") },
    { title: "Upcoming", rows: rows.filter(isUpcoming).sort((a, b) => (a.slot_start || "").localeCompare(b.slot_start || "")) },
    { title: "Earlier & closed", rows: rows.filter((r) => r.status !== "requested" && !isUpcoming(r)) },
  ].filter((g) => g.rows.length);
  const noun = aftercare ? "aftercare visits" : "consultations";

  return (
    <>
      <section className="adm-kpis adm-kpis-4">
        <Link href={link({ status: "requested", q: "" })} className={`adm-kpi${(needConfirm ?? 0) > 0 ? " alert" : ""}`}>
          <span className="adm-kpi-label">Needs confirmation</span>
          <b className="adm-kpi-val">{needConfirm ?? 0}</b>
          <span className="adm-kpi-sub">waiting on you</span>
        </Link>
        <div className="adm-kpi">
          <span className="adm-kpi-label">Today</span>
          <b className="adm-kpi-val">{todayCount}</b>
          <span className="adm-kpi-sub">confirmed {noun}</span>
        </div>
        <Link href={link({ status: "confirmed", q: "" })} className="adm-kpi">
          <span className="adm-kpi-label">Upcoming</span>
          <b className="adm-kpi-val">{upcoming?.length ?? 0}</b>
          <span className="adm-kpi-sub">confirmed, from today</span>
        </Link>
        {aftercare ? (
          <Link href={link({ status: "completed", q: "" })} className="adm-kpi">
            <span className="adm-kpi-label">Completed this month</span>
            <b className="adm-kpi-val">{extra ?? 0}</b>
            <span className="adm-kpi-sub">visits done</span>
          </Link>
        ) : (
          <Link href={link({ focus: "medical", status: "all", q: "" })} className="adm-kpi">
            <span className="adm-kpi-label">Medical, open</span>
            <b className="adm-kpi-val">{extra ?? 0}</b>
            <span className="adm-kpi-sub">requested or confirmed</span>
          </Link>
        )}
      </section>

      <SearchBar view={view} status={status} focus={focus} qRaw={qRaw} link={link} placeholder={`Search ${noun} by name or email`} />
      {!aftercare ? (
        <div className="adm-cseg" role="group" aria-label="Focus">
          {FOCUS.map((f) => (
            <Link key={f.key} href={link({ focus: f.key })} className={focus === f.key ? "on" : undefined} aria-current={focus === f.key ? "true" : undefined}>{f.label}</Link>
          ))}
        </div>
      ) : null}
      <StatusChips statuses={statuses} status={status} counts={counts} link={link} />

      {rows.length === 0 ? (
        <div className="adm-card"><p className="adm-empty">No {noun} match these filters.</p></div>
      ) : (
        groups.map((g) => (
          <section key={g.title} className="adm-cgroup" aria-label={g.title}>
            <h2 className="adm-cgroup-title">{g.title} <span>{g.rows.length}</span></h2>
            <ul className="adm-clist">{g.rows.map((r) => <BookingRow key={r.id} r={r} ready={ready.get(r.id)} aftercare={aftercare} />)}</ul>
          </section>
        ))
      )}
      <Pager path="/admin/consultations" params={{ view: aftercare ? "aftercare" : undefined, status: status === "all" ? undefined : status, focus: focus === "all" ? undefined : focus, q: qRaw || undefined }} page={page} totalPages={totalPages} />
    </>
  );
}

function BookingRow({ r, ready, aftercare }: { r: Booking; ready?: Readiness; aftercare: boolean }) {
  const d = r.slot_start ? new Date(r.slot_start) : null;
  const video = /virtual|online|video/i.test(r.appointment_type || "");
  const tick = (ok: boolean | undefined, label: string) => <span className={`adm-ctick${ok ? " ok" : ""}`}>{ok ? "✓" : "○"} {label}</span>;
  return (
    <li>
      <Link href={`/admin/consultations/${r.id}`} className="adm-crow">
        <DateBlock d={d} />
        <span className="adm-cmain">
          <b>{r.details?.fullName || "Client"}</b>
          <small>{r.details?.email || "no email"}{!d && r.appointment_when ? ` · ${r.appointment_when}` : ""}</small>
          <span className="adm-ctags">
            {aftercare ? (
              <>
                <span className="adm-pill pill-aftercare">{r.details?.aftercare?.need || "Aftercare"}</span>
                {r.details?.aftercare?.piece ? <span className="adm-pill">Order {r.details.aftercare.piece}</span> : null}
              </>
            ) : r.is_medical ? <span className="adm-pill pill-medical">Medical</span> : <span className="adm-pill pill-fashion">Fashion</span>}
            {r.is_custom ? <span className="adm-pill">Custom build</span> : null}
            <span className="adm-pill">{video ? "Video" : "Studio"}</span>
          </span>
        </span>
        <span className="adm-cready">
          {aftercare ? null : (
            <>
              {tick(ready?.intake, "Intake")}
              {tick(ready?.consent, "Consent")}
              {r.is_medical ? tick(ready?.cranial, "Cranial") : null}
              {r.brief?.summary ? <span className="adm-ctick ok">✓ Brief</span> : null}
            </>
          )}
        </span>
        <span className={`adm-pill adm-cstatus st-${r.status}`}>{r.status.replace("_", " ")}</span>
      </Link>
    </li>
  );
}

/* ---------------- custom builds (estimate requests) ---------------- */
async function BuildsView({ db, status, q, qRaw, page, link, statusList }: {
  db: ReturnType<typeof createAdminClient>; status: string; q: string; qRaw: string; page: number;
  link: (o: Record<string, string | undefined>) => string; statusList: string[];
}) {
  let query: Q = db.from("form_submissions").select("id, created_at, client_name, data", { count: "exact" }).eq("type", "builder_request");
  if (status === "new") query = query.or("data->>status.is.null,data->>status.eq.new");
  else if (status !== "all") query = query.eq("data->>status", status);
  if (q) query = query.or(`client_name.ilike.*${q}*,data->contact->>email.ilike.*${q}*,data->>reference.ilike.*${q}*`);
  const { data, count } = await query.order("created_at", { ascending: false }).range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  const rows = (data ?? []) as Build[];
  const totalPages = Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE));
  const counts: Record<string, number> = { all: statusList.length };
  for (const s of statusList) counts[s] = (counts[s] ?? 0) + 1;
  const tile = (key: string, label: string, sub: string) => (
    <Link href={link({ status: key, q: "" })} className={`adm-kpi${key === "new" && (counts.new ?? 0) > 0 ? " alert" : ""}`}>
      <span className="adm-kpi-label">{label}</span>
      <b className="adm-kpi-val">{counts[key] ?? 0}</b>
      <span className="adm-kpi-sub">{sub}</span>
    </Link>
  );

  return (
    <>
      <section className="adm-kpis adm-kpis-4">
        {tile("new", "Received", "waiting for review")}
        {tile("reviewing", "In review", "with Bimpe")}
        {tile("quote_sent", "Quote sent", "awaiting the client")}
        {tile("accepted", "Accepted", "ready to invoice")}
      </section>
      <SearchBar view="builds" status={status} focus="all" qRaw={qRaw} link={link} placeholder="Search requests by name, email or reference" />
      <StatusChips statuses={BUILD_STATUSES} status={status} counts={counts} link={link} />

      {rows.length === 0 ? (
        <div className="adm-card"><p className="adm-empty">No custom-build requests match these filters.</p></div>
      ) : (
        <ul className="adm-clist">
          {rows.map((r) => {
            const st = stageInfo(r.data.status || "new");
            const d = new Date(r.created_at);
            const nameState = r.data.proposedName ? (r.data.proposedNameStatus === "approved" ? "approved" : r.data.proposedNameStatus === "changed" ? "changed" : "awaiting approval") : null;
            return (
              <li key={r.id}>
                <Link href={`/admin/builds/${r.id}`} className="adm-crow">
                  <DateBlock d={d} showTime={false} />
                  <span className="adm-cmain">
                    <b>{stripTags(r.data.contact?.name || r.client_name) || "Client"}</b>
                    <small>{r.data.summary || "Custom wig"}</small>
                    <span className="adm-ctags">
                      {r.data.category === "medical" ? <span className="adm-pill pill-medical">Medical</span> : <span className="adm-pill pill-fashion">Fashion</span>}
                      {r.data.reference ? <span className="adm-pill adm-mono">{r.data.reference}</span> : null}
                      {questionsOf(r.data.history).some((x) => !x.answered) ? <span className="adm-pill prio-attention">Question waiting</span> : null}
                      {nameState ? <span className={`adm-pill${nameState === "awaiting approval" ? " prio-attention" : ""}`}>Name “{r.data.proposedName}” · {nameState}</span> : null}
                    </span>
                  </span>
                  <span className="adm-cready" />
                  <span className={`adm-pill adm-cstatus bst-${r.data.status || "new"}`}>{st.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      <Pager path="/admin/consultations" params={{ view: "builds", status: status === "all" ? undefined : status, q: qRaw || undefined }} page={page} totalPages={totalPages} />
    </>
  );
}

/* ---------------- shared bits ---------------- */
function DateBlock({ d, showTime = true }: { d: Date | null; showTime?: boolean }) {
  return (
    <span className="adm-cdate">
      {d ? (
        <>
          <small>{d.toLocaleDateString("en-US", { timeZone: TZ, month: "short" })}</small>
          <b>{d.toLocaleDateString("en-US", { timeZone: TZ, day: "numeric" })}</b>
          {showTime ? <small>{d.toLocaleTimeString("en-US", { timeZone: TZ, hour: "numeric", minute: "2-digit" })}</small> : null}
        </>
      ) : <small>TBC</small>}
    </span>
  );
}

function SearchBar({ view, status, focus, qRaw, link, placeholder }: { view: string; status: string; focus: string; qRaw: string; link: (o: Record<string, string | undefined>) => string; placeholder: string }) {
  return (
    <form className="adm-cfilters" action="/admin/consultations" method="get">
      {view !== "consultations" ? <input type="hidden" name="view" value={view} /> : null}
      {status !== "all" ? <input type="hidden" name="status" value={status} /> : null}
      {focus !== "all" ? <input type="hidden" name="focus" value={focus} /> : null}
      <input type="search" name="q" defaultValue={qRaw} placeholder={placeholder} aria-label={placeholder} />
      <button type="submit" className="adm-btn">Search</button>
      {qRaw ? <Link href={link({ q: "" })} className="adm-cfilters-clear">Clear</Link> : null}
    </form>
  );
}

function StatusChips({ statuses, status, counts, link }: { statuses: { key: string; label: string }[]; status: string; counts: Record<string, number>; link: (o: Record<string, string | undefined>) => string }) {
  return (
    <div className="adm-cchips" role="group" aria-label="Status">
      {statuses.map((s) => (
        <Link key={s.key} href={link({ status: s.key })} className={status === s.key ? "on" : undefined} aria-current={status === s.key ? "true" : undefined}>
          {s.label} <span>{counts[s.key] ?? 0}</span>
        </Link>
      ))}
    </div>
  );
}
