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
  ArrowRight01Icon,
  UserCircleIcon,
  Delete02Icon,
} from "@hugeicons/core-free-icons";
import { useAuth } from "@/context/AuthContext";
import { useSaved } from "@/context/SavedContext";
import { useClient } from "@/context/ClientContext";
import { readiness } from "@/lib/formStatus";
import { formatPrice } from "@/lib/format";
import { useProductIndex } from "@/lib/useProductIndex";
import { useAccountData } from "@/lib/useAccountData";

const NAV = [
  { key: "overview", icon: DashboardSquare01Icon, label: "Overview" },
  { key: "consultations", icon: Calendar03Icon, label: "My consultations" },
  { key: "builds", icon: Scissor01Icon, label: "My builds" },
  { key: "fit", icon: RulerIcon, label: "Fit & measurements" },
  { key: "orders", icon: PackageIcon, label: "Orders" },
  { key: "saved", icon: FavouriteIcon, label: "Saved styles" },
  { key: "aftercare", icon: RefreshIcon, label: "Aftercare & reminders" },
  { key: "messages", icon: BubbleChatIcon, label: "Messages" },
  { key: "account", icon: Settings01Icon, label: "Account & privacy" },
] as const;

type SectionKey = (typeof NAV)[number]["key"];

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

/* ---------- individual cards ---------- */
function JourneyCard() {
  const { profile } = useClient();
  const { bookings, journeys, ready } = useAccountData();
  if (!ready) return null;
  const j = journeys[0];
  const r = readiness(profile);
  const now = journeyProgress({
    hasBooking: bookings.length > 0,
    specReady: r.ready,
    fulfilment: j?.fulfilment_status,
    delivered: Boolean(j?.delivered_at),
  });

  if (now < 0) {
    return (
      <div className="prfx-card wide">
        <div className="eyebrow">Your journey</div>
        <h3>Let&apos;s begin.</h3>
        <p style={{ color: "var(--ink-2)", fontSize: 14 }}>Book a consultation and we&apos;ll guide you from first question to perfect fit.</p>
        <div className="prfx-acts"><Link className="prfx-p" href="/booking">Book a consultation</Link></div>
      </div>
    );
  }

  return (
    <div className="prfx-card wide">
      <div className="eyebrow">Your journey</div>
      <h3>{now >= 7 ? "Delivered — how are you getting on?" : now >= 2 ? "Your piece is being made with care." : "We're preparing for you."}</h3>
      <div className="prfx-timeline">
        {JOURNEY.map((s, i) => (
          <div key={s} className={i < now ? "done" : i === now ? "now" : ""}>
            <em />
            {s}
          </div>
        ))}
      </div>
      <div className="prfx-acts">
        {!r.f1 ? <Link className="prfx-p" href="/intake">Finish my intake</Link> : null}
        <Link className="prfx-g" href="/booking">{bookings.length ? "Reschedule" : "Book"}</Link>
      </div>
    </div>
  );
}

function UpcomingCard() {
  const { bookings, ready } = useAccountData();
  const next = bookings[0];
  if (!ready) return null;
  if (!next) {
    return (
      <div className="prfx-card">
        <div className="eyebrow">Consultations</div>
        <h3>No consultation booked yet</h3>
        <div className="prfx-empty">
          <p>Book a private fitting — in the Frisco studio or on a video call.</p>
          <Link className="prfx-p" href="/booking">Book a consultation</Link>
        </div>
      </div>
    );
  }
  return (
    <div className="prfx-card">
      <div className="eyebrow">Upcoming consultation</div>
      <h3>{next.appointment_when || "Time to be confirmed"}</h3>
      <dl className="prfx-kv">
        <dt>Type</dt><dd>{next.appointment_type || "To confirm"}</dd>
        {next.is_medical ? (<><dt>Focus</dt><dd>Medical &amp; hair-loss</dd></>) : null}
        <dt>Status</dt><dd style={{ textTransform: "capitalize" }}>{next.status}</dd>
      </dl>
      <div className="prfx-acts">
        <Link className="prfx-p" href="/intake">Help us prepare</Link>
        <Link className="prfx-g" href="/booking">Change</Link>
      </div>
    </div>
  );
}

function FitCard() {
  return (
    <div className="prfx-card">
      <div className="eyebrow">My fit &amp; measurements</div>
      <h3>Average · 21.5&quot;–22.5&quot;</h3>
      <dl className="prfx-kv">
        <dt>Circumference</dt><dd>22&quot;</dd>
        <dt>Front to nape</dt><dd>14.25&quot;</dd>
        <dt>Ear to ear</dt><dd>12&quot;</dd>
      </dl>
      <div className="prfx-acts">
        <Link className="prfx-g" href="/size-guide">Update measurements</Link>
      </div>
    </div>
  );
}

function BuildsCard() {
  const { builds, ready } = useAccountData();
  if (!ready) return null;
  return (
    <div className="prfx-card">
      <div className="eyebrow">My builds</div>
      <h3>Your custom pieces</h3>
      {builds.length === 0 ? (
        <div className="prfx-empty">
          <p>No saved builds yet. Design your own piece in the live builder.</p>
          <Link className="prfx-p" href="/builder">Start a build</Link>
        </div>
      ) : (
        <>
          {builds.map((b) => {
            const steps = Array.isArray(b.selections?.touched) ? b.selections.touched.length : 0;
            const range =
              b.estimate?.low != null && b.estimate?.high != null
                ? `$${b.estimate.low.toLocaleString()}–$${b.estimate.high.toLocaleString()}`
                : null;
            return (
              <div className="prfx-row" key={b.id}>
                <span className="prfx-row-tx">
                  <b>{b.estimate?.summary || "Custom build"}</b>
                  <span>
                    {b.share_code ? `${b.share_code} · ` : ""}
                    {steps}/10 steps{range ? ` · ${range}` : ""}
                  </span>
                </span>
                <span className="prfx-pill">Saved</span>
              </div>
            );
          })}
          <div className="prfx-acts">
            <Link className="prfx-p" href="/builder">Continue in the builder</Link>
          </div>
        </>
      )}
    </div>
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

function OrdersCard() {
  const [orders, setOrders] = useState<ShopOrder[] | null>(null);
  useEffect(() => {
    let alive = true;
    fetch("/api/orders")
      .then((r) => r.json())
      .then((d) => {
        if (alive) setOrders(Array.isArray(d.orders) ? d.orders : []);
      })
      .catch(() => alive && setOrders([]));
    return () => {
      alive = false;
    };
  }, []);

  return (
    <div className="prfx-card">
      <div className="eyebrow">Orders</div>
      <h3>Order history</h3>
      {orders === null ? (
        <p style={{ color: "var(--ink-3)", fontSize: 14 }}>Loading your orders…</p>
      ) : orders.length === 0 ? (
        <div className="prfx-empty">
          <p>No orders yet. When you buy a piece, it&apos;ll show here.</p>
          <Link className="prfx-p" href="/fashion">Shop the collection</Link>
        </div>
      ) : (
        orders.map((o) => (
          <div className="prfx-row" key={o.name}>
            {o.image ? <img src={o.image} alt="" /> : null}
            <span className="prfx-row-tx">
              <b>{o.title || o.name}</b>
              <span>
                {o.name}
                {o.processedAt ? ` · ${new Date(o.processedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}` : ""}
                {` · ${formatPrice(o.total, o.currency)}`}
              </span>
            </span>
            <span className={`prfx-pill${o.fulfillmentStatus === "FULFILLED" ? " ok" : ""}`}>
              {(o.fulfillmentStatus || "UNFULFILLED").replace(/_/g, " ").toLowerCase()}
            </span>
          </div>
        ))
      )}
    </div>
  );
}

function SavedCard() {
  const { saved, remove } = useSaved();
  const index = useProductIndex();
  const byId = new Map(index.map((p) => [p.slug, p]));
  const items = saved.map((s) => byId.get(s)).filter(Boolean);
  return (
    <div className="prfx-card">
      <div className="eyebrow">Saved styles</div>
      <h3>Pieces you&apos;ve loved</h3>
      {items.length === 0 ? (
        <div className="prfx-empty">
          <p>Nothing saved yet. Tap the heart on any piece to keep it here.</p>
          <Link className="prfx-p" href="/fashion">Browse the collection</Link>
        </div>
      ) : (
        items.map((p) => (
          <div className="prfx-row" key={p!.slug}>
            <img src={p!.image || "/images/img-005.jpg"} alt="" />
            <span className="prfx-row-tx">
              <b>{p!.name}</b>
              <span>{formatPrice(p!.price, p!.currency)}</span>
            </span>
            <span className="prfx-row-acts">
              <Link href={`/product/${p!.slug}`} className="prfx-row-view">View</Link>
              <button type="button" aria-label="Remove" onClick={() => remove(p!.slug)}>
                <HugeiconsIcon icon={Delete02Icon} size={16} strokeWidth={1.6} />
              </button>
            </span>
          </div>
        ))
      )}
    </div>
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
    <div className="prfx-card wide">
      <div className="prfx-forms-top">
        <div className="eyebrow">Consultation &amp; forms</div>
        <span className={`prfx-ready${r.ready ? " ok" : ""}`}>
          <span className="prfx-ready-dot" aria-hidden="true" />
          {r.ready ? "Ready to order" : r.missing.length === 2 ? "Intake & consent needed" : r.missing[0] === "intake" ? "Intake needed" : "Consent needed"}
        </span>
      </div>
      <h3>{r.ready ? "You're all set for a medical order." : "A couple of forms to complete."}</h3>
      <p style={{ color: "var(--ink-2)", fontSize: 13.5, marginTop: -2 }}>
        For a medical piece we ask that your intake is submitted and consent signed first. Health questions stay optional; nothing here blocks booking or attending a consultation.
      </p>
      <div className="prfx-forms">
        {rows.map((row) => (
          <Link key={row.label} href={row.href} className="prfx-form-row">
            <span className={`prfx-form-dot${row.ok ? " ok" : ""}`} aria-hidden="true" />
            <span className="prfx-form-label">{row.label}</span>
            <span className={`prfx-form-status${row.ok ? " ok" : ""}`}>{row.status}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}

function AftercareCard() {
  return (
    <div className="prfx-card wide">
      <div className="eyebrow">Aftercare &amp; reminders</div>
      <h3>Looking after your piece</h3>
      <dl className="prfx-kv">
        <dt>Next</dt><dd>Maintenance visit suggested in 6 weeks</dd>
        <dt>Care</dt><dd>Wash every 8–10 wears · store on the stand</dd>
        <dt>Adjust</dt><dd>Free fit adjustment any time</dd>
      </dl>
      <div className="prfx-acts">
        <Link className="prfx-p" href="/booking">Book maintenance</Link>
        <Link className="prfx-g" href="/resources">Care guide</Link>
      </div>
    </div>
  );
}

function MessagesCard() {
  return (
    <div className="prfx-card wide">
      <div className="eyebrow">Messages</div>
      <h3>No new messages</h3>
      <p style={{ color: "var(--ink-2)", fontSize: 14 }}>
        When you book or start a build, your consultant&apos;s notes and reminders show up here.
      </p>
      <div className="prfx-acts">
        <Link className="prfx-p" href="/consult">Message the studio</Link>
      </div>
    </div>
  );
}

function AccountCard({ name, email, onLogout }: { name: string; email: string; onLogout: () => void }) {
  return (
    <div className="prfx-card wide">
      <div className="eyebrow">Account &amp; privacy</div>
      <h3>Your details</h3>
      <dl className="prfx-kv">
        <dt>Name</dt><dd>{name}</dd>
        <dt>Email</dt><dd>{email}</dd>
        <dt>Marketing</dt><dd>Bimz Insider — subscribed</dd>
      </dl>
      <div className="prfx-acts">
        <Link className="prfx-g" href="/resources">Privacy policy</Link>
        <button type="button" className="prfx-g danger" onClick={onLogout}>Sign out</button>
      </div>
    </div>
  );
}

export default function ProfileView() {
  const { user, ready, logout } = useAuth();
  const [active, setActive] = useState<SectionKey>("overview");

  if (!ready) return <section className="view"><div className="wrap prfx" /></section>;

  if (!user) {
    return (
      <section className="view">
        <div className="wrap prfx">
          <div className="prfx-gate">
            <span className="prfx-gate-ic" aria-hidden="true">
              <HugeiconsIcon icon={UserCircleIcon} size={34} strokeWidth={1.4} />
            </span>
            <h1>Sign in to view My Bimz</h1>
            <p>Your consultations, builds, saved pieces and orders live here — sign in or create an account to see them.</p>
            <div className="prfx-gate-cta">
              <Link className="pdx-atc atc full" href="/login">
                Sign in
                <HugeiconsIcon icon={ArrowRight01Icon} size={16} strokeWidth={2} />
              </Link>
              <Link className="pdx-secondary" href="/fashion">Keep browsing</Link>
            </div>
          </div>
        </div>
      </section>
    );
  }

  const firstName = user.name.split(" ")[0];
  const initial = firstName.charAt(0).toUpperCase();

  const content = () => {
    switch (active) {
      case "consultations":
        return (<><UpcomingCard /><FormsCard /><JourneyCard /></>);
      case "builds":
        return <BuildsCard />;
      case "fit":
        return <FitCard />;
      case "orders":
        return <OrdersCard />;
      case "saved":
        return <SavedCard />;
      case "aftercare":
        return <AftercareCard />;
      case "messages":
        return <MessagesCard />;
      case "account":
        return <AccountCard name={user.name} email={user.email} onLogout={logout} />;
      default:
        return (
          <>
            <JourneyCard />
            <FormsCard />
            <UpcomingCard />
            <FitCard />
            <BuildsCard />
            <OrdersCard />
            <SavedCard />
            <AftercareCard />
          </>
        );
    }
  };

  return (
    <section className="view">
      <div className="wrap prfx">
        <div className="crumb">
          <Link href="/">Home</Link> &nbsp;/&nbsp; My Bimz
        </div>
        <div className="prfx-head">
          <div>
            <div className="eyebrow">My Bimz</div>
            <h1>Welcome back, {firstName}.</h1>
            <p>Your consultations, your builds, your fit and your orders — all in one calm place.</p>
          </div>
          <Link className="prfx-book" href="/booking">
            Book my next appointment
            <HugeiconsIcon icon={ArrowRight01Icon} size={16} strokeWidth={2} />
          </Link>
        </div>

        <div className="prfx-layout">
          <aside className="prfx-nav">
            <div className="prfx-who">
              <span className="prfx-av">{initial}</span>
              <span className="prfx-who-tx">
                <b>{user.name}</b>
                <span>{user.email}</span>
              </span>
            </div>
            <nav>
              {NAV.map((n) => (
                <button
                  key={n.key}
                  type="button"
                  className={active === n.key ? "on" : ""}
                  onClick={() => setActive(n.key)}
                >
                  <HugeiconsIcon icon={n.icon} size={18} strokeWidth={1.6} />
                  {n.label}
                </button>
              ))}
            </nav>
            <button type="button" className="prfx-logout" onClick={logout}>
              <HugeiconsIcon icon={Logout01Icon} size={18} strokeWidth={1.6} />
              Sign out
            </button>
          </aside>

          <div className="prfx-grid" key={active}>{content()}</div>
        </div>
      </div>
    </section>
  );
}
