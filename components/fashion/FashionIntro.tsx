import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { SparklesIcon, ArrowUpRight01Icon } from "@hugeicons/core-free-icons";

const CATEGORIES = [
  "All",
  "Short",
  "Mid",
  "Long",
  "Extra long",
  "Toppers",
  "Straight",
  "Wavy",
  "Curly",
  "Fringe",
  "Blonde",
  "Brown",
  "Black",
  "Highlights",
];

export default function FashionIntro() {
  return (
    <section className="fx-intro">
      <div className="wrap">
        <div className="crumb">
          <Link href="/">Home</Link> &nbsp;/&nbsp; Fashion &amp; Everyday Hair
        </div>
        <div className="fx-intro-head">
          <div>
            <div className="eyebrow">Fashion &amp; everyday hair</div>
            <h1>Your look, exactly the way you want it.</h1>
            <p>
              100% human-hair wigs, toppers and custom pieces — ready to wear or built to your
              details. Names, lengths, colours and live-site prices below; photography drops in next.
            </p>
          </div>
          <Link className="fx-guide-cta" href="/guide">
            <span className="fx-guide-ic" aria-hidden="true">
              <HugeiconsIcon icon={SparklesIcon} size={20} strokeWidth={1.7} />
            </span>
            <span className="fx-guide-tx">
              <b>Not sure what suits you?</b>
              <span>Take the one-minute Find My Hair guide</span>
            </span>
            <HugeiconsIcon icon={ArrowUpRight01Icon} size={16} strokeWidth={2} />
          </Link>
        </div>
        <div className="fx-chips">
          {CATEGORIES.map((c, i) => (
            <button key={c} type="button" className={`fx-chip${i === 0 ? " on" : ""}`}>
              {c}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
