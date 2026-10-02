import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { ShoppingBag02Icon, SparklesIcon, Calendar03Icon } from "@hugeicons/core-free-icons";

export default function HomeHero() {
  return (
    <div className="wrap">
      <div className="hero">
        <div>
          <h1>
            Luxury Hair.
            <br />
            Personal Guidance.
          </h1>
          <p className="lead">
            Beautiful 100% human-hair wigs, toppers and custom pieces — with a real person guiding
            you from first question to perfect fit.
          </p>
          <div className="ctas">
            <Link className="btn btn-purple" href="/fashion">
              <HugeiconsIcon icon={ShoppingBag02Icon} size={18} strokeWidth={1.8} />
              <span>Shop Hair</span>
            </Link>
            <Link className="btn btn-line" href="/guide">
              <HugeiconsIcon icon={SparklesIcon} size={18} strokeWidth={1.8} />
              <span>Find My Hair</span>
            </Link>
            <Link className="btn btn-ghost" href="/consult">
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
