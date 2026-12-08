import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { RulerIcon, Layers01Icon, PaintBrush01Icon, ArrowRight02Icon } from "@hugeicons/core-free-icons";

/* "Choosing a topper" — v5 guidance band for /toppers. Every point is drawn
   from the live catalogue: base sizes (Small/Medium/Large in the titles),
   base types (Swiss lace, silk base, tape-in) and lengths (8″–20″). */

const POINTS = [
  {
    icon: RulerIcon,
    k: "Base size",
    p: "Small, Medium or Large — the size of the area the topper covers at the crown. Not sure? We'll measure the area with you at your fitting.",
  },
  {
    icon: Layers01Icon,
    k: "The base",
    p: "Swiss lace for a light, breathable base; silk base for the most natural-looking parting; or tape-in for a secure, low-profile hold.",
  },
  {
    icon: PaintBrush01Icon,
    k: "Length & colour",
    p: "From 8″ to 20″, in colours from black and brunette to blonde and salt & pepper — matched to your own hair so it blends.",
  },
];

export function ChoosingATopper() {
  return (
    <section className="v5-dark">
      <div className="v5wrap v5-section v5-stack-56">
        <div className="v5-rowhead">
          <div className="v5-stack-18" style={{ maxWidth: 760 }}>
            <span className="v5-eyebrow v5-accent">Choosing a topper</span>
            <h2 className="v5-h2">Lift and volume, right where you want it.</h2>
          </div>
          <p className="v5-rowhead-note v5-on2">
            Our human-hair toppers are your go-to for good lift and extra volume at the crown to the
            back of your hair. Three things decide the right one:
          </p>
        </div>
        <ol className="v5-moments v5-moments-3">
          {POINTS.map((pt, i) => (
            <li key={pt.k} className={i === 0 ? "hi" : undefined}>
              <div className="v5-moment-top">
                <span className="v5-moment-n">Nº {String(i + 1).padStart(2, "0")}</span>
                <HugeiconsIcon icon={pt.icon} size={24} strokeWidth={1.5} />
              </div>
              <b>{pt.k}</b>
              <span className="v5-moment-b">{pt.p}</span>
            </li>
          ))}
        </ol>
        <div className="v5-actions">
          <Link className="v5btn v5btn-accent" href="/booking?medical=1">
            Book a topper fitting <HugeiconsIcon icon={ArrowRight02Icon} size={18} strokeWidth={1.5} />
          </Link>
          <Link className="v5ul v5-textlink v5-on2" href="/size-guide">How to measure →</Link>
        </div>
      </div>
    </section>
  );
}
