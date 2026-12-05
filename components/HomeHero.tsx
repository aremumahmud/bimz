import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { ShoppingBag02Icon, Calendar03Icon } from "@hugeicons/core-free-icons";

export default function HomeHero() {
  return (
    <div className="wrap">
      {/* Shortened hero (`hero-short`) so the next section peeks into view without
          cropping the wigs. Headline + two CTAs per the Nov-24 homepage brief;
          "Find My Hair" removed from the hero only (still in nav / guide). The
          editorial three-woman studio image is a separate approved-asset task. */}
      <div className="hero hero-short">
        <div>
          <h1>
            Your Hair,
            <br />
            Your Glory.
          </h1>
          <p className="lead">
            Beautiful 100% human-hair wigs, toppers and custom pieces — with a real person guiding
            you from first question to perfect fit.
          </p>
          <div className="ctas">
            <Link className="btn btn-purple" href="/medical">
              <HugeiconsIcon icon={ShoppingBag02Icon} size={18} strokeWidth={1.8} />
              <span>Shop Wigs &amp; Toppers</span>
            </Link>
            <Link className="btn btn-line" href="/consult">
              <HugeiconsIcon icon={Calendar03Icon} size={18} strokeWidth={1.8} />
              <span>Book Consultation</span>
            </Link>
          </div>
          <div className="support">
            <span>Now in Frisco, Texas</span>
            <span>Virtual consultations</span>
            <span>Worldwide shipping</span>
          </div>
        </div>
      </div>
    </div>
  );
}
