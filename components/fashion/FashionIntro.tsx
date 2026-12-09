import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { SparklesIcon, ArrowUpRight01Icon } from "@hugeicons/core-free-icons";
import { titleCase } from "@/lib/titleCase";

export default function FashionIntro() {
  return (
    <section className="fx-intro">
      <div className="wrap">
        <div className="crumb">
          <Link href="/">Home</Link> &nbsp;/&nbsp; Fashion &amp; Personal Style
        </div>
        <div className="fx-intro-head">
          <div>
            <div className="eyebrow">Fashion &amp; personal style</div>
            <h1>{titleCase("Your look, exactly the way you want it.")}</h1>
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
      </div>
    </section>
  );
}
