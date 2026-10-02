import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  RulerIcon,
  PaintBrush01Icon,
  ArrowUpDownIcon,
  ColorsIcon,
  SparklesIcon,
  Layers01Icon,
  GridIcon,
  FavouriteIcon,
  Scissor01Icon,
  ArrowUpRight01Icon,
} from "@hugeicons/core-free-icons";

const OPTIONS = [
  { icon: RulerIcon, label: "Fit" },
  { icon: PaintBrush01Icon, label: "Texture" },
  { icon: ArrowUpDownIcon, label: "Length" },
  { icon: ColorsIcon, label: "Color" },
  { icon: SparklesIcon, label: "Highlights" },
  { icon: Layers01Icon, label: "Density" },
  { icon: GridIcon, label: "Lace" },
  { icon: FavouriteIcon, label: "Comfort & cap" },
  { icon: Scissor01Icon, label: "Styling" },
];

export default function CustomBuilder() {
  return (
    <div className="wrap section" id="builder-home">
      <div className="builder2">
        <div className="b2-media">
          <img src="/images/builder.jpg" alt="A stylist styling a custom wig" />
        </div>
        <div className="b2-copy">
          <div className="eyebrow">Custom wig builder</div>
          <h2>A wig that is uniquely yours.</h2>
          <p>
            Choose every detail with our guidance and watch your build come together before you
            order. Every custom piece is checked by hand.
          </p>
          <div className="b2-opts">
            {OPTIONS.map((o) => (
              <span className="b2-chip" key={o.label}>
                <HugeiconsIcon icon={o.icon} size={16} strokeWidth={1.7} />
                {o.label}
              </span>
            ))}
          </div>
          <div className="b2-cta">
            <Link className="b2-btn" href="/builder">
              Start Building
              <HugeiconsIcon icon={ArrowUpRight01Icon} size={16} strokeWidth={2} />
            </Link>
            <span className="b2-note">9 steps · about 3 minutes · save &amp; finish anytime</span>
          </div>
        </div>
      </div>
    </div>
  );
}
