import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowRight02Icon, CheckmarkCircle02Icon } from "@hugeicons/core-free-icons";
import V5Frame from "@/components/v5/V5Frame";

export const metadata = { title: "Rent a wig — Bimz Hair" };

/* Wig rental (rebuilt from the original page's content). Rental terms —
   period, pricing, deposit, shipping, rent-to-own — are still to be
   confirmed by Bimz, so the page invites a conversation instead of quoting
   draft terms. */

const STEPS = [
  { t: "Choose & reserve", b: "Pick a style with us, or let us suggest one at a quick consultation, and reserve your dates." },
  { t: "Fitted & styled", b: "Collect from the Frisco studio, fitted and styled for you." },
  { t: "Wear, then return", b: "Enjoy your occasion, then return it in the bag provided. We take care of cleaning." },
];

const FOR = ["Weddings & events", "Photo & video shoots", "Travel", "Trying a new look before you buy", "Special occasions"];

const INCLUDED = [
  "Fitting and styling in the studio",
  "Wig cap and secure-fit essentials",
  "Care guidance for your rental period",
  "A return bag and easy drop-off",
  "Professional cleaning after return",
];

export default function Page() {
  return (
    <V5Frame
      image="/images/banners/rental.webp"
      title="Rent a wig."
      lede="A wedding, a shoot, a milestone, or simply trying a new look before you commit: rent a premium human-hair wig, fitted and styled for you."
    >
      <div className="v5wrap v5-section v5-rent">
        <section aria-labelledby="rent-how">
          <h2 id="rent-how" className="v5-h2-sm">How it works.</h2>
          <ol className="v5-rent-steps">
            {STEPS.map((s, i) => (
              <li key={s.t}>
                <span className="v5tnum">{String(i + 1).padStart(2, "0")}</span>
                <b>{s.t}</b>
                <p>{s.b}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="v5-rent-split">
          <div className="v5-stack-18">
            <h2 className="v5-h2-sm">Perfect for.</h2>
            <p className="v5-body v5-muted">
              Rental is also a gentle way to try a length or colour before choosing a piece of your own.
            </p>
            <ul className="v5-rent-tags">
              {FOR.map((f) => <li key={f}>{f}</li>)}
            </ul>
          </div>
          <div className="v5-stack-18">
            <h2 className="v5-h2-sm">What&apos;s included.</h2>
            <ul className="v5-checks">
              {INCLUDED.map((i) => (
                <li key={i}>
                  <HugeiconsIcon icon={CheckmarkCircle02Icon} size={20} strokeWidth={1.5} />
                  {i}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="v5-rent-ask">
          <div>
            <b>Rental periods, pricing and availability</b>
            <span>
              Every rental is arranged personally. Tell us your date and the look you have in mind, and we&apos;ll
              confirm the styles available, the rental period and the cost before you commit.
            </span>
          </div>
          <div className="v5-actions">
            <Link className="v5btn v5btn-ink" href="/booking">
              Book a rental fitting <HugeiconsIcon icon={ArrowRight02Icon} size={18} strokeWidth={1.5} />
            </Link>
            <a className="v5ul v5-textlink" href="mailto:hello@bimzhair.com?subject=Wig%20rental">Ask about rental</a>
          </div>
        </section>
      </div>
    </V5Frame>
  );
}
