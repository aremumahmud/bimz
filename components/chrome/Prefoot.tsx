import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { CustomerSupportIcon, ArrowUpRight01Icon } from "@hugeicons/core-free-icons";

export default function Prefoot() {
  return (
    <section className="prefoot2">
      <div className="wrap">
        <span className="prefoot2-ic" aria-hidden="true">
          <HugeiconsIcon icon={CustomerSupportIcon} size={26} strokeWidth={1.6} />
        </span>
        <div className="eyebrow">Personal guidance</div>
        <h2>Find your best match — with someone who listens.</h2>
        <p>
          Meet privately with Bimz or a member of her team for help with fit, colour and style.
          We&apos;ll help you choose the right wig or topper, and walk you through the custom and
          comfort options that make a piece feel like your own.
        </p>
        <div className="prefoot2-cta">
          <Link className="prefoot2-primary" href="/booking">
            Book a Consultation
            <HugeiconsIcon icon={ArrowUpRight01Icon} size={16} strokeWidth={2} />
          </Link>
          <Link className="prefoot2-secondary" href="/guide">
            Not ready to talk? Find your match first
          </Link>
        </div>
      </div>
    </section>
  );
}
