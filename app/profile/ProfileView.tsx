"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  DashboardSquare01Icon,
  Calendar03Icon,
  Scissor01Icon,
  RulerIcon,
  PackageIcon,
  FavouriteIcon,
  RefreshIcon,
  BubbleChatIcon,
  Settings01Icon,
  Logout01Icon,
  ArrowRight02Icon,
  UserCircleIcon,
  Delete02Icon,
  Tick02Icon,
  Mail01Icon,
  CallIcon,
  WhatsappIcon,
  Camera01Icon,
  Search01Icon,
  PaintBrush01Icon,
  ShoppingBag02Icon,
  InvoiceIcon,
  HealthIcon,
} from "@hugeicons/core-free-icons";
import { useAuth } from "@/context/AuthContext";
import { useSaved } from "@/context/SavedContext";
import { useClient } from "@/context/ClientContext";
import { readiness } from "@/lib/formStatus";
import { formatPrice } from "@/lib/format";
import { useProductIndex } from "@/lib/useProductIndex";
import { createClient } from "@/lib/supabase/client";
import { useAccountData, type Booking, type CustomBuild, type Journey } from "@/lib/useAccountData";
import Masthead from "@/components/v5/Masthead";
import { Footer } from "@/components/v5/HomeClose";
import { inferFocus, FOCUS_LABEL, type Focus } from "@/lib/myBimzFocus";
import { INTAKE_GROUPS, showValue } from "@/lib/intakeFields";
import { REQUEST_STAGES, stageInfo, nameLine } from "@/lib/buildRequestStatus";
import type { ClientProfile } from "@/context/ClientContext";
import { titleCase } from "@/lib/titleCase";

/* My Bimz dashboard — v5 canvas design. Data sources are unchanged
   (Supabase bookings / custom_builds / order_journeys via useAccountData,
   Shopify orders via /api/orders, saved pieces, the client profile). Every
   card shows the signed-in customer's own data or an honest empty state —
   no placeholder measurements, dates or subscription statuses. */

const NAV = [
  { key: "overview", icon: DashboardSquare01Icon, label: "Overview" },
  { key: "consultations", icon: Calendar03Icon, label: "Consultations" },
  { key: "builds", icon: Scissor01Icon, label: "My builds" },
  { key: "fit", icon: RulerIcon, label: "Fit & measurements" },
  { key: "orders", icon: PackageIcon, label: "Orders" },
  { key: "saved", icon: FavouriteIcon, label: "Saved styles" },
  { key: "aftercare", icon: RefreshIcon, label: "Aftercare" },
  { key: "contact", icon: BubbleChatIcon, label: "Contact the studio" },
  { key: "account", icon: Settings01Icon, label: "Account & privacy" },
] as const;
type SectionKey = (typeof NAV)[number]["key"];
const isSection = (v: string | null): v is SectionKey => NAV.some((n) => n.key === v);

const JOURNEY = ["Consultation", "Specification", "Payment", "In production", "Quality checked", "Dispatched", "Delivered", "Aftercare"];

// Map real data → the furthest reached step index (customer-facing, spec §25).
function journeyProgress(opts: { hasBooking: boolean; specReady: boolean; fulfilment?: string; delivered: boolean }): number {
  if (opts.delivered) return 7; // aftercare
  const f = opts.fulfilment;
  if (f) {
    if (["dispatched", "in_transit", "out_for_delivery", "delivered"].includes(f)) return 5;
    if (["approved", "ready_for_dispatch", "quality_check"].includes(f)) return 4;
    if (["paid", "in_production", "supplier_pending", "supplier_confirmed", "received"].includes(f)) return 3;
    return 2; // invoiced, waiting for payment
  }
  if (opts.specReady) return 1;
  if (opts.hasBooking) return 0;
  return -1;
}

type Account = { bookings: Booking[]; builds: CustomBuild[]; journeys: Journey[]; ready: boolean };
const fmtDate = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "";

/* ---------------- shared bits ---------------- */
function Card({ eyebrow, title, wide, dark, children }: { eyebrow: string; title?: React.ReactNode; wide?: boolean; dark?: boolean; children: React.ReactNode }) {
  return (
    <section className={`v5-dcard${wide ? " wide" : ""}${dark ? " dark" : ""}`}>
      <span className={`v5-eyebrow ${dark ? "v5-accent" : "v5-muted"}`}>{eyebrow}</span>
      {title ? <h3>{title}</h3> : null}
      {children}
    </section>
  );
}
function Empty({ text, href, cta }: { text: string; href: string; cta: string }) {
  return (
    <div className="v5-dempty">
      <p>{text}</p>
      <Link className="v5btn v5btn-ink v5-dbtn" href={href}>{cta} <HugeiconsIcon icon={ArrowRight02Icon} size={16} strokeWidth={1.6} /></Link>
    </div>
  );
}
const Loading = () => <p className="v5-dloading">Loading…</p>;

/* ---------------- cards ---------------- */
function JourneyCard({ acct }: { acct: Account }) {
  const { profile } = useClient();
  if (!acct.ready) return <Card eyebrow="Your journey" wide dark><Loading /></Card>;
  const j = acct.journeys[0];
  const r = readiness(profile);
  const now = journeyProgress({ hasBooking: acct.bookings.length > 0, specReady: r.ready, fulfilment: j?.fulfilment_status, delivered: Boolean(j?.delivered_at) });

  if (now < 0) {
    return (
      <Card eyebrow="Your journey" title="Let's begin." wide dark>
        <p className="v5-dlede">Book a consultation and we&apos;ll guide you from first question to perfect fit.</p>
        <div className="v5-actions"><Link className="v5btn v5btn-accent v5-dbtn" href="/booking">Book a consultation <HugeiconsIcon icon={ArrowRight02Icon} size={16} strokeWidth={1.6} /></Link></div>
      </Card>
    );
  }
  return (
    <Card
      eyebrow={j?.shopify_order_name ? `Your journey · ${j.shopify_order_name}` : "Your journey"}
      title={now >= 7 ? "Delivered — how are you getting on?" : now >= 2 ? "Your piece is being made with care." : "We're preparing for you."}
      wide
      dark
    >
      <ol className="v5-dtimeline" aria-label={`Step ${now + 1} of ${JOURNEY.length}: ${JOURNEY[now]}`}>
        {JOURNEY.map((s, i) => (
          <li key={s} className={i < now ? "done" : i === now ? "now" : undefined} aria-current={i === now ? "step" : undefined}>
            <span>{i < now ? <HugeiconsIcon icon={Tick02Icon} size={11} strokeWidth={2.8} /> : null}</span>
            {s}
          </li>
        ))}
      </ol>
      <div className="v5-actions">
        {!r.f1 ? <Link className="v5btn v5btn-accent v5-dbtn" href="/intake">Finish my intake <HugeiconsIcon icon={ArrowRight02Icon} size={16} strokeWidth={1.6} /></Link> : null}
        <Link className="v5ul v5-textlink v5-on2" href={changeHref(latestConsultation(acct.bookings)) ?? "/booking"}>{changeHref(latestConsultation(acct.bookings)) ? "Reschedule my consultation" : "Book a consultation"}</Link>
      </div>
    </Card>
  );
}

const isAftercareBk = (b: Booking) => b.details?.purpose === "aftercare";
const isOpenBk = (b: Booking) => !["completed", "cancelled", "no_show"].includes(String(b.status));
/** Latest consultation (not aftercare), preferring one that's still open. */
function latestConsultation(list: Booking[]): Booking | undefined {
  const c = list.filter((b) => !isAftercareBk(b));
  return c.find(isOpenBk) ?? c[0];
}

/** /booking in change mode for an open booking, else null (completed/cancelled can't be moved). */
function changeHref(bk: Booking | undefined): string | null {
  if (!bk || !isOpenBk(bk)) return null;
  const type = /virtual|online|video/i.test(bk.appointment_type || "") ? "virtual" : "studio";
  const q = new URLSearchParams({ change: String(bk.id), type });
  if (isAftercareBk(bk)) q.set("purpose", "aftercare");
  if (bk.appointment_when) q.set("was", bk.appointment_when);
  return `/booking?${q.toString()}`;
}

function AppointmentsCard({ acct }: { acct: Account }) {
  if (!acct.ready) return null;
  const open = acct.bookings.filter(isOpenBk);
  if (open.length < 2) return null; // a single appointment is already shown above
  return (
    <Card eyebrow="All appointments" title="Coming up" wide>
      <ul className="v5-dvisits-list">
        {open.map((b) => (
          <li key={b.id}>
            <span className={`v5-dtag${isAftercareBk(b) ? " care" : ""}`}>{isAftercareBk(b) ? "Aftercare" : "Consultation"}</span>
            <span>
              <b>{b.appointment_when || "Time to be confirmed"}</b>
              <small>{(b.appointment_type || "").replace(/^Aftercare visit · /, "") || "To confirm"}</small>
            </span>
            <span className={`v5-dpill${b.status === "confirmed" ? " ok" : ""}`}>{b.status}</span>
            {changeHref(b) ? <Link className="v5ul v5-dvisit-change" href={changeHref(b)!}>Change time</Link> : null}
          </li>
        ))}
      </ul>
    </Card>
  );
}

function UpcomingCard({ acct }: { acct: Account }) {
  if (!acct.ready) return <Card eyebrow="Consultation"><Loading /></Card>;
  const next = latestConsultation(acct.bookings);
  if (!next) {
    return (
      <Card eyebrow="Consultation" title="No consultation booked yet">
        <Empty text="Book a private fitting — in the Frisco or Oakville studio, or on a video call." href="/booking" cta="Book a consultation" />
      </Card>
    );
  }
  return (
    <Card eyebrow="Your latest consultation" title={next.appointment_when || "Time to be confirmed"}>
      <dl className="v5-dkv">
        <div><dt>Type</dt><dd>{next.appointment_type || "To confirm"}</dd></div>
        {next.is_medical ? <div><dt>Focus</dt><dd>Medical &amp; hair-loss</dd></div> : null}
        <div><dt>Status</dt><dd><span className={`v5-dpill${next.status === "confirmed" ? " ok" : ""}`}>{next.status}</span></dd></div>
      </dl>
      <div className="v5-actions">
        <Link className="v5btn v5btn-ink v5-dbtn" href="/intake">Help us prepare <HugeiconsIcon icon={ArrowRight02Icon} size={16} strokeWidth={1.6} /></Link>
        {changeHref(next) ? <Link className="v5ul v5-textlink" href={changeHref(next)!}>Change time</Link> : <Link className="v5ul v5-textlink" href="/booking">Book again</Link>}
      </div>
    </Card>
  );
}

/* Read-only "what I sent" summaries, shown when a completed form row is opened. */
const fmtWhen = (iso?: string) =>
  iso ? new Date(iso).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" }) : "";
function KV({ rows }: { rows: [string, string | undefined | null][] }) {
  const shown = rows.filter((r): r is [string, string] => !!r[1]);
  if (!shown.length) return <p className="v5-dform-none">Nothing recorded yet.</p>;
  return (
    <dl className="v5-dform-kv">
      {shown.map(([k, v]) => (
        <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
      ))}
    </dl>
  );
}
function FormSummary({ id, profile }: { id: string; profile: ClientProfile }) {
  const pr = profile as unknown as Record<string, string | string[] | boolean | undefined>;
  if (id === "intake") {
    return (
      <>
        <KV rows={[["Privacy notice", profile.ackPrivacy ? `Acknowledged${profile.ackPrivacyAt ? ` · ${fmtWhen(profile.ackPrivacyAt)}` : ""}` : "Not acknowledged"]]} />
        {INTAKE_GROUPS.map((g) => {
          const rows = g.fields
            .filter(([k]) => pr[k] !== undefined && pr[k] !== "" && !(Array.isArray(pr[k]) && !(pr[k] as string[]).length))
            .map(([k, label]) => [label, showValue(pr[k] as string | string[] | boolean)] as [string, string]);
          if (!rows.length) return null;
          return (
            <div key={g.title} className="v5-dform-group">
              <h4>{g.title}</h4>
              <KV rows={rows} />
            </div>
          );
        })}
      </>
    );
  }
  if (id === "consent") {
    return <KV rows={[["Consent", profile.signedConsultConsent ? "Signed" : "Not signed"], ["Signed on behalf of someone", profile.repAuthority ? "Yes" : undefined]]} />;
  }
  if (id === "cranial") {
    return <KV rows={[["Consent", profile.completed?.cranial ? "Signed" : "Not signed"]]} />;
  }
  if (id === "disclosure") {
    const d = profile.disclosure;
    return (
      <KV
        rows={[
          ["Information we may share", d?.may?.join(", ")],
          ["Shared with", d?.who],
          ["Purpose", d?.purpose],
          ["Sent by", d?.how],
          ["Signed", d?.signedAt ? fmtWhen(d.signedAt) : profile.completed?.disclosure ? "Yes" : undefined],
          ["Expires", d?.signedAt ? "12 months after signing (unless you set another date)" : undefined],
        ]}
      />
    );
  }
  if (id === "photo") {
    return (
      <KV
        rows={[
          ["Private fitting photos", profile.photoA ? (profile.photoA === "Yes" ? "Allowed" : "Not allowed") : undefined],
          ["Sharing publicly", profile.photoBShare ? (profile.photoBShare === "Yes" ? "Allowed" : "Not allowed") : "Not allowed (unless you say yes)"],
        ]}
      />
    );
  }
  if (id === "billing") {
    const mid = profile.memberId ? `•••• ${profile.memberId.slice(-4)}` : undefined;
    return (
      <KV
        rows={[
          ["Type of plan", profile.planType],
          ["Plan name", profile.planName],
          ["Member ID", mid],
          ["Group number", profile.groupNo],
          ["Billing authorization", profile.signedBilling ? "Signed" : "Not signed"],
        ]}
      />
    );
  }
  return null;
}

function FormsCard({ focus = "medical" }: { focus?: Focus }) {
  const { profile } = useClient();
  const r = readiness(profile);
  // Hair-loss care shows every medical form (each marked required / optional); personal style the short list.
  const billsPlan = !!profile.payment?.some((p) => ["My health insurance", "Medicaid"].includes(p));
  const medicalView = focus === "medical";
  const billingDone = !!profile.signedBilling && !!profile.completed?.billing;
  const rows: { id: string; label: string; need: string; status: string; ok: boolean; href: string }[] = [
    { id: "intake", label: "Pre-Consultation Intake (F1)", need: "Required", status: profile.completed?.intake ? "Submitted" : "Not sent", ok: !!profile.completed?.intake, href: "/intake" },
    { id: "consent", label: "Consultation & Fitting Consent (F2)", need: "Required", status: profile.signedConsultConsent ? "Signed" : "Not signed", ok: !!profile.signedConsultConsent, href: "/consent" },
    ...(medicalView
      ? [{ id: "cranial", label: "Cranial Prosthesis Service Consent", need: "Required for a medical piece", status: profile.completed?.cranial ? "Signed" : "Not signed", ok: !!profile.completed?.cranial, href: "/consent/cranial" }]
      : []),
    { id: "photo", label: "Photo Authorization", need: "Optional", status: profile.photoA ? (profile.photoA === "Yes" ? "Yes" : "No") : "Not asked", ok: !!profile.completed?.photo, href: "/photo-authorization" },
    ...(medicalView || billsPlan
      ? [{ id: "billing", label: "Insurance Billing & Financial Responsibility (F7)", need: billsPlan ? "Required — you're paying with insurance or Medicaid" : "Only if we bill your insurance or Medicaid", status: billingDone ? "Signed" : billsPlan ? "Details requested" : "Not needed yet", ok: billingDone, href: "/insurance-billing" }]
      : []),
    ...(medicalView
      ? [{ id: "disclosure", label: "Health Information Disclosure Authorization", need: "Optional — only if you'd like us to share with someone", status: profile.completed?.disclosure ? "Signed" : "Not signed", ok: !!profile.completed?.disclosure, href: "/authorization" }]
      : []),
  ];
  return (
    <Card
      eyebrow="Consultation & forms"
      title={focus === "medical" ? (r.ready ? "You're all set for a medical order." : "A couple of forms to complete.") : "Before your consultation"}
      wide
    >
      <div className="v5-dforms-top">
        <span className={`v5-dpill${r.ready ? " ok" : " warn"}`}>
          {r.ready ? "Ready to order" : r.missing.length === 2 ? "Intake & consent needed" : r.missing[0] === "intake" ? "Intake needed" : "Consent needed"}
        </span>
        <p>{focus === "medical"
          ? "For a medical piece we ask that your intake is submitted and consent signed first. Health questions stay optional; nothing here blocks booking or attending a consultation."
          : "A short intake helps us prepare for your visit. Everything is optional and nothing here blocks booking or attending a consultation."}</p>
      </div>
      <ul className="v5-dforms">
        {rows.map((row) =>
          row.ok ? (
            // Completed: open to read back what was sent, with an edit link.
            <li key={row.id}>
              <details className="v5-dform-open">
                <summary>
                  <span className="v5-ddot ok" aria-hidden="true"><HugeiconsIcon icon={Tick02Icon} size={11} strokeWidth={2.8} /></span>
                  <b>{row.label}<small className="v5-dform-need">{row.need}</small></b>
                  <span className="v5-dform-status ok">{row.status}</span>
                  <span className="v5-dform-view">View</span>
                </summary>
                <div className="v5-dform-body">
                  <FormSummary id={row.id} profile={profile} />
                  <Link className="v5ul v5-dform-edit" href={row.href}>Edit my answers →</Link>
                </div>
              </details>
            </li>
          ) : (
            <li key={row.id}>
              <Link href={row.href}>
                <span className="v5-ddot" aria-hidden="true" />
                <b>{row.label}<small className="v5-dform-need">{row.need}</small></b>
                <span className="v5-dform-status">{row.status}</span>
                <HugeiconsIcon icon={ArrowRight02Icon} size={16} strokeWidth={1.6} />
              </Link>
            </li>
          ),
        )}
      </ul>
    </Card>
  );
}

function FitCard({ acct }: { acct: Account }) {
  const { profile } = useClient();
  const latestCap = acct.builds.map((b) => b.selections?.capSize).find((c) => typeof c === "string") as string | undefined;
  const has = Boolean(profile.headMeasurement || profile.measureAtVisit || latestCap);
  if (!has) {
    return (
      <Card eyebrow="Fit & measurements" title="No measurements yet">
        <Empty text="Add your head measurement in your intake — or ask us to measure you at your consultation." href="/intake" cta="Add my measurement" />
        <Link className="v5ul v5-textlink v5-dsub" href="/size-guide">How to measure →</Link>
      </Card>
    );
  }
  return (
    <Card eyebrow="Fit & measurements" title={profile.headMeasurement ? `Head circumference ${profile.headMeasurement}` : profile.measureAtVisit ? "We'll measure you at your visit" : "Your fit"}>
      <dl className="v5-dkv">
        {profile.headMeasurement ? <div><dt>Circumference</dt><dd>{profile.headMeasurement}</dd></div> : null}
        {profile.measureAtVisit ? <div><dt>Measuring</dt><dd>At your consultation</dd></div> : null}
        {latestCap ? <div><dt>Cap size (latest build)</dt><dd>{latestCap}</dd></div> : null}
      </dl>
      <div className="v5-actions">
        <Link className="v5btn v5btn-ink v5-dbtn" href="/intake?step=style">Update measurements <HugeiconsIcon icon={ArrowRight02Icon} size={16} strokeWidth={1.6} /></Link>
        <Link className="v5ul v5-textlink" href="/size-guide">Size guide</Link>
      </div>
    </Card>
  );
}

function BuildsCard({ acct, wide }: { acct: Account; wide?: boolean }) {
  if (!acct.ready) return <Card eyebrow="My builds" wide={wide}><Loading /></Card>;
  return (
    <Card eyebrow="My builds" title="Your custom pieces" wide={wide}>
      {acct.builds.length === 0 ? (
        <Empty text="No saved builds yet. Design your own piece in the builder, then request a quote." href="/builder" cta="Start a build" />
      ) : (
        <>
          <ul className="v5-drows">
            {acct.builds.map((b) => {
              const steps = Array.isArray(b.selections?.touched) ? b.selections.touched.length : 0;
              return (
                <li key={b.id}>
                  <span className="v5-drow-ic" aria-hidden="true"><HugeiconsIcon icon={Scissor01Icon} size={18} strokeWidth={1.6} /></span>
                  <span className="v5-drow-tx">
                    <b>{b.estimate?.summary || "Custom build"}</b>
                    <span className="v5tnum">{[b.share_code, `${steps}/5 steps`, fmtDate(b.created_at)].filter(Boolean).join(" · ")}</span>
                  </span>
                  {b.share_code ? (
                    <Link className="v5-drow-go" href={`/builder?code=${encodeURIComponent(b.share_code)}`}>Resume</Link>
                  ) : (
                    <span className="v5-dpill">Saved</span>
                  )}
                </li>
              );
            })}
          </ul>
          <p className="v5-dnote">Custom pieces are quote-request only — request an estimate from the builder and we&apos;ll reply with a quote.</p>
        </>
      )}
    </Card>
  );
}

type ShopOrder = {
  id: string;
  name: string;
  processedAt: string | null;
  financialStatus: string | null;
  fulfillmentStatus: string | null;
  total: number;
  currency: string;
  title: string;
  image: string | null;
  itemCount: number;
};

function OrdersCard({ wide }: { wide?: boolean }) {
  const [orders, setOrders] = useState<ShopOrder[] | null>(null);
  useEffect(() => {
    let alive = true;
    fetch("/api/orders")
      .then((r) => r.json())
      .then((d) => alive && setOrders(Array.isArray(d.orders) ? d.orders : []))
      .catch(() => alive && setOrders([]));
    return () => {
      alive = false;
    };
  }, []);

  return (
    <Card eyebrow="Orders" title="Order history" wide={wide}>
      {orders === null ? (
        <Loading />
      ) : orders.length === 0 ? (
        <Empty text="No orders yet. When you buy a piece, it'll show here with its delivery status." href="/fashion" cta="Shop the collection" />
      ) : (
        <ul className="v5-drows">
          {orders.map((o) => (
            <li key={o.name}>
              <Link className="v5-drow-link" href={`/profile/orders/${o.id}`} aria-label={`Order ${o.name}: view details`}>
              <span className="v5-drow-thumb">
                {o.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={o.image} alt="" />
                ) : (
                  <HugeiconsIcon icon={PackageIcon} size={18} strokeWidth={1.5} />
                )}
              </span>
              <span className="v5-drow-tx">
                <b>{o.title || o.name}</b>
                <span className="v5tnum">{[o.name, fmtDate(o.processedAt), formatPrice(o.total, o.currency)].filter(Boolean).join(" · ")}</span>
              </span>
              <span className={`v5-dpill${o.fulfillmentStatus === "FULFILLED" ? " ok" : ""}`}>
                {(o.fulfillmentStatus || "UNFULFILLED").replace(/_/g, " ").toLowerCase()}
              </span>
              <HugeiconsIcon icon={ArrowRight02Icon} size={16} strokeWidth={2} className="v5-drow-go" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function SavedCard({ wide }: { wide?: boolean }) {
  const { saved, remove } = useSaved();
  const index = useProductIndex();
  const byId = new Map(index.map((p) => [p.slug, p]));
  const items = saved.map((s) => byId.get(s)).filter((p): p is NonNullable<typeof p> => Boolean(p));
  return (
    <Card eyebrow="Saved styles" title="Pieces you've loved" wide={wide}>
      {items.length === 0 ? (
        <Empty text="Nothing saved yet. Tap the heart on any piece to keep it here." href="/fashion" cta="Browse the collection" />
      ) : (
        <ul className="v5-dsaved">
          {items.map((p) => (
            <li key={p.slug}>
              <Link href={`/product/${p.slug}`} className="v5-dsaved-pic" aria-label={p.name}>
                {p.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.image} alt="" />
                ) : (
                  <HugeiconsIcon icon={Camera01Icon} size={20} strokeWidth={1.4} />
                )}
              </Link>
              <span className="v5-dsaved-tx">
                <Link href={`/product/${p.slug}`}>{p.name}</Link>
                <span className="v5tnum">{formatPrice(p.price, p.currency)}</span>
              </span>
              <button type="button" className="v5-dsaved-rm" aria-label={`Remove ${p.name} from saved`} onClick={() => remove(p.slug)}>
                <HugeiconsIcon icon={Delete02Icon} size={16} strokeWidth={1.6} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function AftercareCard({ acct }: { acct: Account }) {
  const delivered = acct.journeys.find((j) => j.delivered_at);
  const visits = acct.bookings.filter((b) => isAftercareBk(b) && b.status !== "cancelled");
  return (
    <Card eyebrow="Aftercare" title={delivered ? "Looking after your piece" : "Care starts the day it arrives"} wide>
      {delivered ? (
        <p className="v5-dlede">
          Delivered {fmtDate(delivered.delivered_at)}{delivered.shopify_order_name ? ` · ${delivered.shopify_order_name}` : ""}. Fit adjustments are free —
          book a maintenance visit whenever it needs a refresh.
        </p>
      ) : (
        <p className="v5-dlede">Once your piece is delivered, its care notes and reminders will appear here.</p>
      )}
      {visits.length ? (
        <div className="v5-dvisits">
          <span className="v5-dvisits-title">Your aftercare visits</span>
          <ul>
            {visits.map((v) => (
              <li key={v.id}>
                <span>
                  <b>{v.appointment_when || "Time to be confirmed"}</b>
                  <small>
                    {(v.appointment_type || "Aftercare visit").replace(/^Aftercare visit · /, "")}
                    {v.details?.aftercare?.need ? ` · ${v.details.aftercare.need}` : ""}
                    {v.details?.aftercare?.piece ? ` · order ${v.details.aftercare.piece}` : ""}
                  </small>
                </span>
                <span className={`v5-dpill${v.status === "confirmed" ? " ok" : ""}`}>{v.status}</span>
                {changeHref(v) ? <Link className="v5ul v5-dvisit-change" href={changeHref(v)!}>Change time</Link> : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <ul className="v5-dcare">
        <li><b>Washing</b><span>Every 8–10 wears, with sulphate-free care.</span></li>
        <li><b>Storing</b><span>On a stand or form, away from heat and sun.</span></li>
        <li><b>Adjustments</b><span>Free fit adjustments, any time.</span></li>
      </ul>
      <div className="v5-actions">
        <Link
          className="v5btn v5btn-ink v5-dbtn"
          href={`/booking?purpose=aftercare${delivered?.shopify_order_name ? `&piece=${encodeURIComponent(delivered.shopify_order_name)}` : ""}`}
        >
          Book an aftercare visit <HugeiconsIcon icon={ArrowRight02Icon} size={16} strokeWidth={1.6} />
        </Link>
        <Link className="v5ul v5-textlink" href="/resources">Care guide</Link>
      </div>
    </Card>
  );
}

function ContactCard() {
  const ways = [
    { icon: Mail01Icon, label: "Email", value: "hello@bimzhair.com", href: "mailto:hello@bimzhair.com" },
    { icon: CallIcon, label: "Call or text", value: "+1 (832) 359-9658", href: "tel:+18323599658" },
    { icon: WhatsappIcon, label: "WhatsApp", value: "Message us", href: "https://wa.me/18323599658" },
  ];
  return (
    <Card eyebrow="Contact the studio" title="We're a message away." wide>
      <p className="v5-dlede">Questions about a booking, a build or an order? Reach your consultant directly.</p>
      <div className="v5-dcontact">
        {ways.map((w) => (
          <a key={w.label} href={w.href} {...(w.href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
            <HugeiconsIcon icon={w.icon} size={22} strokeWidth={1.5} />
            <span><small>{w.label}</small><b>{w.value}</b></span>
          </a>
        ))}
      </div>
    </Card>
  );
}

function AccountCard({ name, email, onLogout }: { name: string; email: string; onLogout: () => void }) {
  const { profile, patch } = useClient();
  const [editing, setEditing] = useState(false);
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [f, setF] = useState({ name: "", mobile: "", contactMethod: "", joinInsider: false });
  const begin = () => {
    setF({
      name: profile.fullName || name || "",
      mobile: profile.mobile || "",
      contactMethod: profile.contactMethod || "Email",
      joinInsider: profile.joinInsider === true,
    });
    setState("idle");
    setEditing(true);
  };
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const fullName = f.name.replace(/\s+/g, " ").trim().slice(0, 120);
    if (fullName.length < 2) return setState("error");
    setState("saving");
    // Profile (shared with every form) + the account's display name (header, greeting).
    patch({
      fullName,
      mobile: f.mobile.trim().slice(0, 40) || undefined,
      contactMethod: f.contactMethod as ClientProfile["contactMethod"],
      joinInsider: f.joinInsider,
    });
    try {
      const { error } = await createClient().auth.updateUser({ data: { full_name: fullName } });
      if (error) throw error;
      setState("saved");
      setEditing(false);
    } catch {
      setState("error");
    }
  };

  const insider = profile.joinInsider === true ? "Subscribed" : profile.joinInsider === false ? "Not subscribed" : "Not set";
  return (
    <Card eyebrow="Account & privacy" title="Your details" wide>
      {editing ? (
        <form className="v5-dedit" onSubmit={save} noValidate>
          <label>
            <span>Full name</span>
            <input value={f.name} maxLength={120} autoComplete="name" required onChange={(e) => setF({ ...f, name: e.target.value })} />
          </label>
          <label>
            <span>Email</span>
            <input value={email} disabled aria-describedby="dedit-email-note" />
            <small id="dedit-email-note">This is your sign-in, so it can&apos;t be changed here. Contact us if you need to change it.</small>
          </label>
          <label>
            <span>Mobile</span>
            <input value={f.mobile} maxLength={40} type="tel" autoComplete="tel" placeholder="For reminders & updates" onChange={(e) => setF({ ...f, mobile: e.target.value })} />
          </label>
          <fieldset>
            <legend>Preferred contact</legend>
            <div className="v5-dedit-opts">
              {["Email", "Text message", "Phone call"].map((m) => (
                <button key={m} type="button" aria-pressed={f.contactMethod === m} className={f.contactMethod === m ? "on" : undefined} onClick={() => setF({ ...f, contactMethod: m })}>
                  {m}
                </button>
              ))}
            </div>
          </fieldset>
          <label className="v5-dedit-check">
            <input type="checkbox" checked={f.joinInsider} onChange={(e) => setF({ ...f, joinInsider: e.target.checked })} />
            <span>Send me Bimz Insider emails (news, new arrivals and private offers)</span>
          </label>
          {state === "error" ? <p className="v5-dedit-err" role="alert">Please add your name, then try again. If it keeps failing, please contact us.</p> : null}
          <div className="v5-actions">
            <button type="submit" className="v5btn v5btn-ink v5-dbtn" disabled={state === "saving"}>{state === "saving" ? "Saving…" : "Save changes"}</button>
            <button type="button" className="v5-dedit-cancel" onClick={() => setEditing(false)}>Cancel</button>
          </div>
        </form>
      ) : (
        <>
          <dl className="v5-dkv">
            <div><dt>Name</dt><dd>{profile.fullName || name || "—"}</dd></div>
            <div><dt>Email</dt><dd>{email}</dd></div>
            <div><dt>Mobile</dt><dd>{profile.mobile || "—"}</dd></div>
            <div><dt>Preferred contact</dt><dd>{profile.contactMethod || "Email"}</dd></div>
            <div><dt>Bimz Insider emails</dt><dd>{insider}</dd></div>
          </dl>
          {state === "saved" ? <p className="v5-dedit-ok" role="status">Your details are saved.</p> : null}
          <div className="v5-actions">
            <button type="button" className="v5btn v5btn-ink v5-dbtn" onClick={begin}>Edit my details <HugeiconsIcon icon={ArrowRight02Icon} size={16} strokeWidth={1.6} /></button>
            <Link className="v5ul v5-textlink" href="/policies/privacy">Privacy policy</Link>
            <button type="button" className="v5-dsignout" onClick={onLogout}>
              <HugeiconsIcon icon={Logout01Icon} size={16} strokeWidth={1.6} /> Sign out
            </button>
          </div>
        </>
      )}
    </Card>
  );
}

/* ---------------- estimate requests (custom wig) ---------------- */
type MyRequest = {
  id: string; reference: string | null; submittedAt: string; summary: string | null; status: string;
  proposedName: string | null; nameStatus: string | null; approvedName: string | null; clientNote: string | null;
  quote?: { price: number; validUntil: string; response: string | null; link: string | null } | null;
  shipping?: { label: string; trackUrl: string | null } | null;
};

function RequestsCard({ wide }: { wide?: boolean }) {
  const [reqs, setReqs] = useState<MyRequest[] | null>(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    let alive = true;
    fetch("/api/builds/mine")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => alive && setReqs(Array.isArray(d.requests) ? d.requests : []))
      .catch(() => alive && setErr(true));
    return () => { alive = false; };
  }, []);

  if (err) return <Card eyebrow="Estimate requests" wide={wide}><p className="v5-dlede">We couldn&apos;t load your requests just now.</p></Card>;
  if (!reqs) return <Card eyebrow="Estimate requests" wide={wide}><Loading /></Card>;
  if (!reqs.length) {
    return (
      <Card eyebrow="Estimate requests" title="No estimate requests yet" wide={wide}>
        <Empty text="Design a custom wig and tap “Request an estimate” — you can follow its progress here." href="/builder" cta="Design a custom wig" />
      </Card>
    );
  }
  return (
    <Card eyebrow="Estimate requests" title="Your custom wig requests" wide={wide}>
      <ul className="v5-dreqs">
        {reqs.map((r) => {
          const closed = r.status === "declined";
          const at = REQUEST_STAGES.findIndex((x) => x.key === r.status);
          const st = stageInfo(r.status);
          const name = nameLine(r.proposedName, r.nameStatus, r.approvedName);
          return (
            <li key={r.id} className={closed ? "closed" : undefined}>
              <div className="v5-dreq-top">
                <b>{r.summary || "Custom wig"}</b>
                <span className="v5tnum">{r.reference} · {fmtDate(r.submittedAt)}</span>
              </div>
              {closed ? (
                <p className="v5-dreq-status">{st.client}</p>
              ) : (
                <>
                  <ol className="v5-dreq-steps" aria-label={`Stage: ${st.label}`}>
                    {REQUEST_STAGES.map((x, i) => (
                      <li key={x.key} className={i < at ? "done" : i === at ? "now" : undefined} aria-current={i === at ? "step" : undefined}>
                        <span aria-hidden="true">{i < at ? <HugeiconsIcon icon={Tick02Icon} size={10} strokeWidth={3} /> : null}</span>
                        {x.label}
                      </li>
                    ))}
                  </ol>
                  <p className="v5-dreq-status">{st.client}</p>
                </>
              )}
              {r.quote?.link ? (
                <div className="v5-dreq-quote">
                  <p><span>Your quote</span><b>${r.quote.price.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</b><small>Valid until {fmtDate(r.quote.validUntil)}</small></p>
                  <a className="v5btn v5btn-ink v5-dbtn" href={r.quote.link}>View &amp; respond</a>
                </div>
              ) : null}
              {r.shipping ? (
                <div className="v5-dreq-quote">
                  <p><span>Shipping</span><b>{r.shipping.label}</b></p>
                  {r.shipping.trackUrl ? <a className="v5btn v5btn-ink v5-dbtn" href={r.shipping.trackUrl}>Track your order</a> : null}
                </div>
              ) : null}
              {name ? <p className="v5-dreq-name"><span>Wig name</span>{name}</p> : null}
              {r.clientNote ? <p className="v5-dreq-note"><span>From Bimz</span>{r.clientNote}</p> : null}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

/* ---------------- focus: shortcuts + switch ---------------- */
const SHORTCUTS: Record<Focus, { icon: typeof Search01Icon; label: string; sub: string; href: string }[]> = {
  medical: [
    { icon: HealthIcon, label: "Medical & hair loss support", sub: "Wig or topper, fitting and comfort", href: "/medical-support" },
    { icon: InvoiceIcon, label: "Insurance & Medicaid", sub: "What's covered and what you'll need", href: "/policies/insurance-guide" },
    { icon: RulerIcon, label: "Size & Fit", sub: "Measure, and compare comfortable caps", href: "/size-guide" },
    { icon: ShoppingBag02Icon, label: "Medical wigs & toppers", sub: "Comfort-first pieces", href: "/medical" },
  ],
  fashion: [
    { icon: Search01Icon, label: "Find My Hair", sub: "A one-minute guide to your next look", href: "/guide" },
    { icon: PaintBrush01Icon, label: "Custom Wig", sub: "Design yours and request an estimate", href: "/builder" },
    { icon: ShoppingBag02Icon, label: "Fashion wigs", sub: "Every length, texture and colour", href: "/fashion" },
    { icon: Calendar03Icon, label: "Rent a wig", sub: "For an occasion or a first try", href: "/rental" },
  ],
};

function ShortcutsCard({ focus }: { focus: Focus }) {
  return (
    <Card eyebrow={focus === "medical" ? "Helpful for you" : "For your next look"} title={focus === "medical" ? "Care, comfort and coverage" : "Find your next piece"} wide>
      <ul className="v5-dshort">
        {SHORTCUTS[focus].map((x) => (
          <li key={x.href}>
            <Link href={x.href}>
              <span className="v5-dshort-ic" aria-hidden="true"><HugeiconsIcon icon={x.icon} size={20} strokeWidth={1.6} /></span>
              <span><b>{x.label}</b><small>{x.sub}</small></span>
              <HugeiconsIcon icon={ArrowRight02Icon} size={16} strokeWidth={1.6} />
            </Link>
          </li>
        ))}
      </ul>
      {focus === "medical" ? (
        <p className="v5-dmedicaid">Bimz accepts Medicaid. Contact us to confirm your plan, what&apos;s covered, and what you&apos;ll need before you order.</p>
      ) : null}
    </Card>
  );
}

function FocusSwitch({ focus, inferred, onChange }: { focus: Focus; inferred: boolean; onChange: (f: Focus) => void }) {
  return (
    <div className="v5-dfocus">
      <span className="v5-dfocus-label" id="dfocus-label">My focus</span>
      <div className="v5-dfocus-seg" role="radiogroup" aria-labelledby="dfocus-label">
        {(["medical", "fashion"] as const).map((f) => (
          <button key={f} type="button" role="radio" aria-checked={focus === f} className={focus === f ? "on" : undefined} onClick={() => onChange(f)}>
            {FOCUS_LABEL[f]}
          </button>
        ))}
      </div>
      <span className="v5-dfocus-hint">
        {inferred ? "Picked from your bookings and answers. Switch any time." : "Saved to your account. Switch any time."}
      </span>
    </div>
  );
}

/* ---------------- page ---------------- */
export default function ProfileView() {
  const { user, ready, logout } = useAuth();
  const acct = useAccountData(); // fetched once, shared by every card
  const { saved } = useSaved();
  const { profile, patch } = useClient();
  const [active, setActive] = useState<SectionKey>("overview");
  // Which view comes first: the client's saved choice, else inferred from what they've done.
  const { focus, source } = inferFocus({
    chosen: profile.focus,
    bookings: acct.bookings,
    lookingFor: profile.lookingFor,
    builds: acct.builds,
    payment: profile.payment,
  });
  const setFocus = (f: Focus) => patch({ focus: f });

  // Deep-linkable sections: /profile?tab=orders
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("tab");
    if (isSection(t)) setActive(t);
  }, []);
  const go = (k: SectionKey) => {
    setActive(k);
    const url = k === "overview" ? window.location.pathname : `${window.location.pathname}?tab=${k}`;
    window.history.replaceState(window.history.state, "", url);
  };

  const shell = (body: React.ReactNode, hero: React.ReactNode) => (
    <section className="view v5page">
      <section className="v5hero v5hero-solid">
        <Masthead />
        {hero ? (
          <div className="v5-bannerband">
            <picture>
              <source media="(max-width: 760px)" srcSet="/images/banners/account-mobile.webp" type="image/webp" />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="v5-banner-img v5-banner-img--low" src="/images/banners/account.webp" alt="" aria-hidden="true" fetchPriority="high" />
            </picture>
            {hero}
          </div>
        ) : null}
      </section>
      {body}
      <Footer />
    </section>
  );

  if (!ready) return shell(<section className="v5wrap v5-section"><p className="v5-bag-loading">Loading My Bimz…</p></section>, null);

  if (!user) {
    return shell(
      <section className="v5wrap v5-section">
        <div className="v5-empty v5-bag-empty">
          <HugeiconsIcon icon={UserCircleIcon} size={36} strokeWidth={1.3} />
          <h2 className="v5-h2-sm">Sign in to view My Bimz.</h2>
          <p className="v5-muted">Your consultations, builds, saved pieces and orders live here — sign in or create an account to see them.</p>
          <div className="v5-actions">
            <Link className="v5btn v5btn-ink" href="/login?next=/profile">Sign in <HugeiconsIcon icon={ArrowRight02Icon} size={18} strokeWidth={1.5} /></Link>
            <Link className="v5ul v5-textlink" href="/login?mode=signup&next=/profile">Create an account</Link>
          </div>
        </div>
      </section>,
      <div className="v5wrap v5-shophero">
        <div className="v5-shophero-copy">
          {/* <span className="v5eyebrow">My Bimz</span> — eyebrow removed from banners */}
          <h1 className="v5h1 v5-shophero-title">{titleCase("Your hair journey.")}</h1>
        </div>
      </div>,
    );
  }

  const firstName = (user.name || "").trim().split(" ")[0];
  const initial = (firstName || user.email || "?").charAt(0).toUpperCase();
  const latest = latestConsultation(acct.bookings);

  const stats = [
    { k: latest?.appointment_when || (acct.ready ? "—" : "…"), v: "Latest consultation" },
    { k: acct.ready ? String(acct.builds.length) : "…", v: acct.builds.length === 1 ? "Saved build" : "Saved builds" },
    { k: String(saved.length), v: "Saved styles" },
  ];

  const content = () => {
    switch (active) {
      case "consultations":
        return (<><UpcomingCard acct={acct} /><AppointmentsCard acct={acct} /><FitCard acct={acct} /><FormsCard focus={focus} /><JourneyCard acct={acct} /></>);
      case "builds":
        return (<><RequestsCard wide /><BuildsCard acct={acct} wide /></>);
      case "fit":
        return <FitCard acct={acct} />;
      case "orders":
        return <OrdersCard wide />;
      case "saved":
        return <SavedCard wide />;
      case "aftercare":
        return <AftercareCard acct={acct} />;
      case "contact":
        return <ContactCard />;
      case "account":
        return <AccountCard name={user.name} email={user.email} onLogout={logout} />;
      default:
        // Same cards in both views — the focus decides what comes first and what's highlighted.
        return focus === "medical" ? (
          <>
            <UpcomingCard acct={acct} />
            <FitCard acct={acct} />
            <FormsCard focus="medical" />
            <ShortcutsCard focus="medical" />
            <JourneyCard acct={acct} />
            <AftercareCard acct={acct} />
            <OrdersCard wide />
            <SavedCard />
            <BuildsCard acct={acct} />
            <RequestsCard wide />
          </>
        ) : (
          <>
            <UpcomingCard acct={acct} />
            {acct.bookings.some((b) => isAftercareBk(b) && isOpenBk(b)) ? <AftercareCard acct={acct} /> : null}
            <BuildsCard acct={acct} />
            <RequestsCard wide />
            <ShortcutsCard focus="fashion" />
            <SavedCard />
            <OrdersCard wide />
            <JourneyCard acct={acct} />
            <FitCard acct={acct} />
            <FormsCard focus="fashion" />
          </>
        );
    }
  };

  return shell(
    <section className="v5wrap v5-section v5-dash">
      <aside className="v5-dnav">
        <div className="v5-dwho">
          <span className="v5-avatar" aria-hidden="true">{initial}</span>
          <span>
            <b>{user.name || "Your account"}</b>
            <small>{user.email}</small>
          </span>
        </div>
        <nav aria-label="My Bimz sections">
          {NAV.map((n) => (
            <button key={n.key} type="button" aria-current={active === n.key ? "page" : undefined} onClick={() => go(n.key)}>
              <HugeiconsIcon icon={n.icon} size={18} strokeWidth={1.6} />
              {n.label}
            </button>
          ))}
        </nav>
        <button type="button" className="v5-dsignout" onClick={logout}>
          <HugeiconsIcon icon={Logout01Icon} size={16} strokeWidth={1.6} /> Sign out
        </button>
      </aside>
      <div className="v5-dmain">
        <FocusSwitch focus={focus} inferred={source !== "chosen"} onChange={setFocus} />
        <div className="v5-dgrid" key={`${active}-${focus}`}>{content()}</div>
      </div>
    </section>,
    <div className="v5wrap v5-shophero">
      <div className="v5-shophero-copy">
        {/* Breadcrumb + eyebrow removed from the banner (kept for easy restore)
        <nav aria-label="Breadcrumb" className="v5-crumb">
          <Link className="v5ul" href="/">Home</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">My Bimz</span>
        </nav>
        <span className="v5eyebrow">My Bimz</span>
        */}
        <h1 className="v5h1 v5-shophero-title">{firstName ? `${titleCase("Welcome back,")} ${firstName}.` : titleCase("Welcome back.")}</h1>
        <p className="v5lede">
          {focus === "medical"
            ? "Your consultations, forms, fit and care: all in one calm, private place."
            : "Your consultations, builds, saved looks and orders: all in one place."}
        </p>
        {/* figures + booking sit under the welcome, clear of the banner photo */}
        <dl className="v5-dstats">
          {stats.map((s) => (
            <div key={s.v}><dt>{s.v}</dt><dd className="v5tnum">{s.k}</dd></div>
          ))}
          <Link className="v5btn v5btn-light v5-dbook" href="/booking">Book my next appointment <HugeiconsIcon icon={ArrowRight02Icon} size={16} strokeWidth={1.6} /></Link>
        </dl>
      </div>
    </div>,
  );
}
