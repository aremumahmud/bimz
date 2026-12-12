import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowRight02Icon, CheckmarkCircle02Icon } from "@hugeicons/core-free-icons";
import ShopHero from "@/components/shop/ShopHero";
import { Footer } from "@/components/v5/HomeClose";

export const metadata = { title: "Medical & Hair Loss Support — Bimz Hair" };

/* Medical support — where "Explore Medical Support" lands. Short wig/topper
   and fitting guidance, Medicaid information (exact approved wording), and
   separate routes to book a private consultation or shop. */

const MEDICAID = "Bimz accepts Medicaid. Contact us to confirm your plan, what's covered, and what you'll need before you order.";

const CHOICES = [
  {
    t: "A medical wig",
    b: "Full coverage for significant or total hair loss, such as alopecia or hair loss during chemotherapy. Soft, breathable caps are chosen for sensitive scalps.",
    href: "/medical",
    cta: "Shop Medical Wigs",
  },
  {
    t: "A topper",
    b: "For thinning at the part or crown while you still have some of your own hair. It clips in to add lift and coverage exactly where you need it.",
    href: "/toppers",
    cta: "Shop Toppers",
  },
];

const FITTING = [
  "A private, unhurried appointment in the Frisco or Oakville studio, or by video.",
  "We measure your head and talk through your scalp, routine and comfort.",
  "Comfort-first options: mono tops, silicone grip strips and glueless bands.",
  "Your piece is cut, styled and adjusted for you, with fit adjustments afterwards.",
];

export default function Page() {
  return (
    <section className="view v5page">
      <ShopHero
        image="/images/banners/medical-support.webp"
        crumb="Medical support"
        eyebrow="Medical & Hair Loss Support"
        title="Care that feels like care."
        lede="Alopecia, chemotherapy, thinning: whatever brought you here, you'll be met with privacy, patience and beautiful options."
      />

      <section className="v5wrap v5-section v5-stack-40">
        <div className="v5-stack-18">
          <span className="v5-eyebrow v5-muted">Wig or topper?</span>
          <h2 className="v5-h2-sm">Start with how much coverage you need.</h2>
        </div>
        <div className="v5-ms-choices">
          {CHOICES.map((c) => (
            <div key={c.t} className="v5-ms-card">
              <b>{c.t}</b>
              <p>{c.b}</p>
              <Link className="v5ul v5-textlink v5-inline-icon" href={c.href}>
                {c.cta} <HugeiconsIcon icon={ArrowRight02Icon} size={18} strokeWidth={1.5} />
              </Link>
            </div>
          ))}
        </div>
        <p className="v5-ms-note">Not sure which? That&apos;s exactly what a consultation is for.</p>
      </section>

      <section className="v5-band v5-band-paper2">
        <div className="v5wrap v5-section v5-ms-split">
          <div className="v5-stack-18">
            <span className="v5-eyebrow v5-muted">Your fitting</span>
            <h2 className="v5-h2-sm">What to expect.</h2>
            <ul className="v5-checks">
              {FITTING.map((f) => (
                <li key={f}>
                  <HugeiconsIcon icon={CheckmarkCircle02Icon} size={20} strokeWidth={1.5} />
                  {f}
                </li>
              ))}
            </ul>
          </div>
          <aside className="v5-ms-medicaid" aria-labelledby="medicaid-title">
            <span className="v5-eyebrow">Medicaid</span>
            <h2 id="medicaid-title">Insurance &amp; Medicaid</h2>
            <p>{MEDICAID}</p>
            <div className="v5-ms-contact">
              <a className="v5ul" href="tel:+18323599658">+1 (832) 359-9658</a>
              <a className="v5ul" href="mailto:hello@bimzhair.com">hello@bimzhair.com</a>
            </div>
            <Link className="v5ul v5-ms-more" href="/policies/insurance-guide">
              Insurance &amp; Medicaid details →
            </Link>
          </aside>
        </div>
      </section>

      <section className="v5-dark">
        <div className="v5wrap v5-section v5-ctaband">
          <div className="v5-stack-18" style={{ maxWidth: 620 }}>
            <span className="v5-eyebrow v5-accent">Next step</span>
            <h2 className="v5-h2-sm" style={{ color: "#fff" }}>Book privately, or browse first.</h2>
          </div>
          <div className="v5-actions">
            <Link className="v5btn v5btn-accent" href="/booking?medical=1">
              Book a private consultation <HugeiconsIcon icon={ArrowRight02Icon} size={18} strokeWidth={1.5} />
            </Link>
            <Link className="v5btn v5btn-ghost" href="/medical">Shop Medical Wigs</Link>
            <Link className="v5btn v5btn-ghost" href="/toppers">Shop Toppers</Link>
          </div>
        </div>
      </section>
      <Footer />
    </section>
  );
}
