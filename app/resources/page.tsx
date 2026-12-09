import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowRight02Icon,
  Search01Icon,
  RulerIcon,
  FavouriteIcon,
  InvoiceIcon,
  PaintBrush01Icon,
  BubbleChatIcon,
  DocumentValidationIcon,
  SparklesIcon,
  PaintBoardIcon,
  LeftToRightListBulletIcon,
  BrushIcon,
  HairDryerIcon,
  Bookmark02Icon,
  Note01Icon,
  MagicWand01Icon,
} from "@hugeicons/core-free-icons";
import V5Frame from "@/components/v5/V5Frame";

export const metadata = { title: "Guides & resources — Bimz Hair" };

/* Guides & resources hub (rebuilt): every card links to a real page. */

const GROUPS = [
  {
    title: "Getting started",
    items: [
      { icon: Search01Icon, title: "Find My Hair", desc: "A few gentle questions to point you to the right collection.", href: "/guide" },
      { icon: RulerIcon, title: "Size & Fit", desc: "Measure your head in four steps and compare cap types.", href: "/size-guide" },
      { icon: PaintBoardIcon, title: "Colour Guide", desc: "Our eight base shades, highlight options and how to choose.", href: "/resources/colour-guide" },
      { icon: LeftToRightListBulletIcon, title: "Length Guide", desc: "From an 8\" bob to 30\" waist length, where each length falls.", href: "/resources/length-guide" },
      { icon: BrushIcon, title: "Hair, Texture & Density", desc: "Human hair, Silky vs Yaki vs Kinky, curl patterns and fullness.", href: "/resources/hair-texture-density" },
      { icon: BubbleChatIcon, title: "FAQs", desc: "Answers to the questions clients ask us most.", href: "/faq" },
    ],
  },
  {
    title: "Wearing & caring",
    items: [
      { icon: HairDryerIcon, title: "Caring for Your Wig", desc: "Washing, drying, styling and storing, step by step.", href: "/resources/wig-care" },
      { icon: Bookmark02Icon, title: "Wearing & Securing", desc: "Wig caps, grips, glueless bands and silicone strips explained.", href: "/resources/wearing-your-wig" },
      { icon: MagicWand01Icon, title: "Aftercare Visits", desc: "Free fit adjustments, repairs, and wash & style in the studio.", href: "/booking?purpose=aftercare" },
    ],
  },
  {
    title: "Medical & hair loss",
    items: [
      { icon: FavouriteIcon, title: "Medical & Hair Loss Support", desc: "Wig or topper, what a fitting looks like, and how we help.", href: "/medical-support" },
      { icon: InvoiceIcon, title: "Insurance, Medicaid & payment", desc: "Paying yourself, insurance, Medicaid, HSA and FSA.", href: "/policies/insurance-guide" },
      { icon: DocumentValidationIcon, title: "Documents & forms", desc: "Intake, consent and billing forms, in plain language.", href: "/policies" },
    ],
  },
  {
    title: "Consultations & custom pieces",
    items: [
      { icon: Note01Icon, title: "Your Consultation Guide", desc: "What happens at a consultation, and how to prepare.", href: "/resources/consultation-guide" },
      { icon: PaintBrush01Icon, title: "Custom Wig", desc: "Design your piece in six steps and request an estimate.", href: "/builder" },
      { icon: SparklesIcon, title: "The Bimz Story", desc: "From Oakville to Frisco: who we are and how we work.", href: "/our-story" },
    ],
  },
];

export default function Page() {
  return (
    <V5Frame
      image="/images/banners/resources.webp"
      title="Guides & resources."
      lede="Everything you need, in one place. Start wherever you are, and if a question isn't answered here, a real person is one message away."
    >
      <div className="v5wrap v5-section v5-res">
        {GROUPS.map((g) => (
          <section key={g.title} className="v5-res-group" aria-labelledby={`res-${g.title}`}>
            <h2 id={`res-${g.title}`} className="v5-res-title">{g.title}</h2>
            <ul className="v5-res-grid">
              {g.items.map((it) => (
                <li key={it.href}>
                  <Link href={it.href} className="v5-res-card">
                    <span className="v5-res-ic" aria-hidden="true">
                      <HugeiconsIcon icon={it.icon} size={22} strokeWidth={1.6} />
                    </span>
                    <b>{it.title}</b>
                    <span>{it.desc}</span>
                    <span className="v5-res-go" aria-hidden="true">
                      <HugeiconsIcon icon={ArrowRight02Icon} size={18} strokeWidth={1.7} />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
        <div className="v5-res-help">
          <div>
            <b>Can&apos;t find what you need?</b>
            <span>Call or text +1 (832) 359-9658, or email hello@bimzhair.com. We reply within a day.</span>
          </div>
          <div className="v5-actions">
            <Link className="v5btn v5btn-ink" href="/consult">Talk to us <HugeiconsIcon icon={ArrowRight02Icon} size={18} strokeWidth={1.5} /></Link>
            <a className="v5ul v5-textlink" href="mailto:hello@bimzhair.com">Email us</a>
          </div>
        </div>
      </div>
    </V5Frame>
  );
}
