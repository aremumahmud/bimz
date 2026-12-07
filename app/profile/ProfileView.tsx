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
} from "@hugeicons/core-free-icons";
import { useAuth } from "@/context/AuthContext";
import { useSaved } from "@/context/SavedContext";
import { useClient } from "@/context/ClientContext";
import { readiness } from "@/lib/formStatus";
import { formatPrice } from "@/lib/format";
import { useProductIndex } from "@/lib/useProductIndex";
import { useAccountData, type Booking, type CustomBuild, type Journey } from "@/lib/useAccountData";
import Masthead from "@/components/v5/Masthead";
import { Footer } from "@/components/v5/HomeClose";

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
  const order = ["confirmed", "supplier_pending", "supplier_confirmed", "received", "quality_check", "approved", "ready_for_dispatch", "dispatched", "in_transit", "delivered"];
  if (opts.delivered) return 7; // aftercare
  const f = opts.fulfilment;
  if (f) {
    const i = order.indexOf(f);
    if (i >= order.indexOf("dispatched")) return 5;
    if (i >= order.indexOf("approved")) return 4;
    if (i >= order.indexOf("received")) return 3;
    if (i >= order.indexOf("confirmed")) return 2; // payment done → in production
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
        <Link className="v5ul v5-textlink v5-on2" href="/booking">{acct.bookings.length ? "Reschedule" : "Book"} a consultation</Link>
      </div>
    </Card>
  );
}

function UpcomingCard({ acct }: { acct: Account }) {
  if (!acct.ready) return <Card eyebrow="Consultation"><Loading /></Card>;
  const next = acct.bookings[0];
  if (!next) {
    return (
      <Card eyebrow="Consultation" title="No consultation booked yet">
        <Empty text="Book a private fitting — in the Frisco studio or on a video call." href="/booking" cta="Book a consultation" />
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
        <Link className="v5ul v5-textlink" href="/booking">Change</Link>
      </div>
    </Card>
  );
}

function FormsCard() {
  const { profile } = useClient();
  const r = readiness(profile);
  const rows: { label: string; status: string; ok: boolean; href: string }[] = [
    { label: "Pre-Consultation Intake (F1)", status: profile.completed?.intake ? "Submitted" : "Not sent", ok: !!profile.completed?.intake, href: "/intake" },
    { label: "Consultation & Fitting Consent (F2)", status: profile.signedConsultConsent ? "Signed" : "Not signed", ok: !!profile.signedConsultConsent, href: "/consent" },
    { label: "Photo Authorization", status: profile.photoA ? (profile.photoA === "Yes" ? "Yes" : "No") : "Not asked", ok: !!profile.completed?.photo, href: "/photo-authorization" },
    ...(profile.payment?.some((p) => ["My health insurance", "Medicaid"].includes(p))
      ? [{ label: "Insurance Billing (F7)", status: profile.signedBilling ? "Signed" : "Details requested", ok: !!profile.signedBilling, href: "/insurance-billing" }]
      : []),
  ];
  return (
    <Card
      eyebrow="Consultation & forms"
      title={r.ready ? "You're all set for a medical order." : "A couple of forms to complete."}
      wide
    >
      <div className="v5-dforms-top">
        <span className={`v5-dpill${r.ready ? " ok" : " warn"}`}>
          {r.ready ? "Ready to order" : r.missing.length === 2 ? "Intake & consent needed" : r.missing[0] === "intake" ? "Intake needed" : "Consent needed"}
        </span>
        <p>For a medical piece we ask that your intake is submitted and consent signed first. Health questions stay optional; nothing here blocks booking or attending a consultation.</p>
      </div>
      <ul className="v5-dforms">
        {rows.map((row) => (
          <li key={row.label}>
            <Link href={row.href}>
              <span className={`v5-ddot${row.ok ? " ok" : ""}`} aria-hidden="true">{row.ok ? <HugeiconsIcon icon={Tick02Icon} size={11} strokeWidth={2.8} /> : null}</span>
              <b>{row.label}</b>
              <span className={`v5-dform-status${row.ok ? " ok" : ""}`}>{row.status}</span>
              <HugeiconsIcon icon={ArrowRight02Icon} size={16} strokeWidth={1.6} />
            </Link>
          </li>
        ))}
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
        <Link className="v5btn v5btn-ink v5-dbtn" href="/intake">Update measurements <HugeiconsIcon icon={ArrowRight02Icon} size={16} strokeWidth={1.6} /></Link>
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
                    <span className="v5tnum">{[b.share_code, `${steps}/9 choices`, fmtDate(b.created_at)].filter(Boolean).join(" · ")}</span>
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
      <ul className="v5-dcare">
        <li><b>Washing</b><span>Every 8–10 wears, with sulphate-free care.</span></li>
        <li><b>Storing</b><span>On a stand or form, away from heat and sun.</span></li>
        <li><b>Adjustments</b><span>Free fit adjustments, any time.</span></li>
      </ul>
      <div className="v5-actions">
        <Link className="v5btn v5btn-ink v5-dbtn" href="/booking">Book maintenance <HugeiconsIcon icon={ArrowRight02Icon} size={16} strokeWidth={1.6} /></Link>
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
  const { profile } = useClient();
  const insider = profile.joinInsider === true ? "Subscribed" : profile.joinInsider === false ? "Not subscribed" : "Not set";
  return (
    <Card eyebrow="Account & privacy" title="Your details" wide>
      <dl className="v5-dkv">
        <div><dt>Name</dt><dd>{name || "—"}</dd></div>
        <div><dt>Email</dt><dd>{email}</dd></div>
        {profile.mobile ? <div><dt>Mobile</dt><dd>{profile.mobile}</dd></div> : null}
        {profile.contactMethod ? <div><dt>Preferred contact</dt><dd>{profile.contactMethod}</dd></div> : null}
        <div><dt>Bimz Insider emails</dt><dd>{insider}</dd></div>
      </dl>
      <div className="v5-actions">
        <Link className="v5btn v5btn-ink v5-dbtn" href="/intake">Update my details <HugeiconsIcon icon={ArrowRight02Icon} size={16} strokeWidth={1.6} /></Link>
        <Link className="v5ul v5-textlink" href="/policies/privacy">Privacy policy</Link>
        <button type="button" className="v5-dsignout" onClick={onLogout}>
          <HugeiconsIcon icon={Logout01Icon} size={16} strokeWidth={1.6} /> Sign out
        </button>
      </div>
    </Card>
  );
}

/* ---------------- page ---------------- */
export default function ProfileView() {
  const { user, ready, logout } = useAuth();
  const acct = useAccountData(); // fetched once, shared by every card
  const { saved } = useSaved();
  const [active, setActive] = useState<SectionKey>("overview");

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
        {hero}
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
          <span className="v5eyebrow">My Bimz</span>
          <h1 className="v5h1 v5-shophero-title">Your hair journey.</h1>
        </div>
      </div>,
    );
  }

  const firstName = (user.name || "").trim().split(" ")[0];
  const initial = (firstName || user.email || "?").charAt(0).toUpperCase();
  const latest = acct.bookings[0];

  const stats = [
    { k: latest?.appointment_when || (acct.ready ? "—" : "…"), v: "Latest consultation" },
    { k: acct.ready ? String(acct.builds.length) : "…", v: acct.builds.length === 1 ? "Saved build" : "Saved builds" },
    { k: String(saved.length), v: "Saved styles" },
  ];

  const content = () => {
    switch (active) {
      case "consultations":
        return (<><UpcomingCard acct={acct} /><FitCard acct={acct} /><FormsCard /><JourneyCard acct={acct} /></>);
      case "builds":
        return <BuildsCard acct={acct} wide />;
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
        return (
          <>
            <JourneyCard acct={acct} />
            <UpcomingCard acct={acct} />
            <FitCard acct={acct} />
            <FormsCard />
            <BuildsCard acct={acct} />
            <SavedCard />
            <OrdersCard wide />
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
      <div className="v5-dgrid" key={active}>{content()}</div>
    </section>,
    <div className="v5wrap v5-shophero">
      <div className="v5-shophero-copy">
        <nav aria-label="Breadcrumb" className="v5-crumb">
          <Link className="v5ul" href="/">Home</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">My Bimz</span>
        </nav>
        <span className="v5eyebrow">My Bimz</span>
        <h1 className="v5h1 v5-shophero-title">{firstName ? `Welcome back, ${firstName}.` : "Welcome back."}</h1>
        <p className="v5lede">Your consultations, your builds, your fit and your orders — all in one calm place.</p>
      </div>
      <dl className="v5-dstats">
        {stats.map((s) => (
          <div key={s.v}><dt>{s.v}</dt><dd className="v5tnum">{s.k}</dd></div>
        ))}
        <Link className="v5btn v5btn-light v5-dbook" href="/booking">Book my next appointment <HugeiconsIcon icon={ArrowRight02Icon} size={16} strokeWidth={1.6} /></Link>
      </dl>
    </div>,
  );
}
