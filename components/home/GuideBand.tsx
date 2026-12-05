import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  BubbleChatIcon,
  SparklesIcon,
  CustomerSupportIcon,
  ArrowUpRight01Icon,
} from "@hugeicons/core-free-icons";

const STEPS = [
  { icon: BubbleChatIcon, label: "Tell us what you're looking for" },
  { icon: SparklesIcon, label: "See the pieces matched to you" },
  { icon: CustomerSupportIcon, label: "Talk it through, only if you'd like" },
];

export default function GuideBand() {
  return (
    <div className="wrap section">
      <div className="guideband2">
        <div className="gb-media">
          <img src="/images/guide-band-consult.jpg" alt="A consultation at the Bimz Hair studio, with wigs on display" />
        </div>
        <div className="gb-content">
          <div className="eyebrow">Find My Hair</div>
          <h2>Not sure where to start?</h2>
          <p>
            First time, or just looking for a better fit? A few gentle questions and we&apos;ll point
            you to the right piece — no pressure, and no wrong answers.
          </p>
          <ul className="gb-steps">
            {STEPS.map((s) => (
              <li key={s.label}>
                <span className="st-ic" aria-hidden="true">
                  <HugeiconsIcon icon={s.icon} size={18} strokeWidth={1.7} />
                </span>
                {s.label}
              </li>
            ))}
          </ul>
          <div className="gb-cta">
            <Link className="gb-primary" href="/guide">
              Take the one-minute guide
              <HugeiconsIcon icon={ArrowUpRight01Icon} size={16} strokeWidth={2} />
            </Link>
            <Link className="gb-secondary" href="/booking">
              Book a free consultation
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
