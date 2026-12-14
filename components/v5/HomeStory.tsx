import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  FavouriteIcon,
  Layers01Icon,
  UserIcon,
  Mail01Icon,
  Search01Icon,
  Scissor01Icon,
  PaintBrush01Icon,
  SparklesIcon,
  ArrowRight02Icon,
  ArrowUpRight01Icon,
  ViewIcon,
  Shield01Icon,
} from "@hugeicons/core-free-icons";

/* Home sections ported from the "v5" frame of the Bimz design canvas
   (colours + collection under the hero, ticker, promise, fitting, cap lab, guide and medical bands). Static,
   server-rendered; real routes and /public images replace canvas placeholders. */

const Arrow = () => <HugeiconsIcon icon={ArrowRight02Icon} size={18} strokeWidth={1.5} />;

/* ---------------- values ticker ---------------- */
const VALUES = [
  "100% Human hair",
  "Hand-tied lace fronts",
  "Medical & hair-loss care",
  "Custom colour & cut",
  "Private fittings",
  "Virtual, worldwide",
];

export function Ticker() {
  return (
    <section aria-label="What we stand for" className="v5-tickwrap v5-ticker-band">
      <div className="v5-ticker">
        {[...VALUES, ...VALUES].map((v, i) => (
          <span key={i} className="v5-ticker-item" aria-hidden={i >= VALUES.length || undefined}>
            {v}
            <span className="v5-dot" />
          </span>
        ))}
      </div>
    </section>
  );
}

/* ---------------- The Promise ---------------- */
const PROMISES = [
  { icon: FavouriteIcon, t: "Every texture, matched", b: "Straight, wave, curl and coil in 100% human hair, matched to how your own hair moves." },
  { icon: Layers01Icon, t: "Every base, comfort-first", b: "Lace fronts, full lace, mono tops and sensitive-scalp caps — chosen for how it feels, then how it looks." },
  { icon: UserIcon, t: "Every woman, guided", b: "A real person with you from the first question to the final cut — in Frisco, Oakville or by video, anywhere." },
];

export function PromiseChapter() {
  return (
    <section id="promise" className="v5wrap v5-section v5-promise">
      <div className="v5-chapter">
        <span className="v5-eyebrow v5-muted">The Promise</span>
      </div>
      <div className="v5-promise-body">
        <p className="v5-promise-lede">
          A wig is a quiet promise.{" "}
          <span>
            To the world: this is simply my hair. To the woman wearing it: nothing today will give
            you away or let you down.
          </span>{" "}
          We built Bimz Hair to keep both.
        </p>
        <div className="v5-promise-grid">
          {PROMISES.map((p) => (
            <div key={p.t}>
              <HugeiconsIcon icon={p.icon} size={24} strokeWidth={1.5} />
              <b>{p.t}</b>
              <span>{p.b}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------------- The Fitting (dark) ---------------- */
const MOMENTS = [
  { n: "01", icon: Mail01Icon, t: "The consult", b: "We listen first — your hair story, your routine, what you want to feel when you look up. In person or by video.", href: "/booking", cta: "Book a consult" },
  { n: "02", icon: Search01Icon, t: "The match", b: "We narrow it down together — medical or fashion, cap style, length and texture that suit your face and your days.", href: "/guide", cta: "Find my hair" },
  { n: "03", icon: Scissor01Icon, t: "The fitting", b: "We fit the cap to your head, not the other way round — adjusting the hairline, density and comfort until it disappears.", href: "/builder", cta: "Custom builder", hi: true },
  { n: "04", icon: PaintBrush01Icon, t: "Colour & cut", b: "Toned, highlighted and cut to frame you — so it reads as yours and nobody else's from day one.", href: "/fashion", cta: "Explore styles" },
  { n: "05", icon: SparklesIcon, t: "The Reveal", b: "The moment you look up and it's just you — only more. That's the whole point of everything above.", href: "/our-story", cta: "Our story" },
];

export function Fitting() {
  return (
    <section id="fitting" className="v5-dark" style={{ scrollMarginTop: 24 }}>
      <div className="v5wrap v5-section v5-stack-56">
        <div className="v5-rowhead">
          <div className="v5-stack-18" style={{ maxWidth: 760 }}>
            <span className="v5-eyebrow v5-accent">The Fitting</span>
            <h2 className="v5-h2">Your first piece, in five moments.</h2>
          </div>
          <p className="v5-rowhead-note v5-on2">
            No rush, no pressure, no clinical feeling. Here is exactly how it goes, from hello to the
            reveal.
          </p>
        </div>
        <ol className="v5-moments">
          {MOMENTS.map((m) => (
            <li key={m.n} className={m.hi ? "hi" : undefined}>
              <div className="v5-moment-top">
                <span className="v5-moment-n">{m.n}</span>
                <HugeiconsIcon icon={m.icon} size={24} strokeWidth={1.5} />
              </div>
              <b>{m.t}</b>
              <span className="v5-moment-b">{m.b}</span>
              <Link href={m.href} className="v5ul v5-moment-cta">
                {m.cta} →
              </Link>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* ---------------- The Colours (sits directly under the hero) ---------------- */
const SHADES = [
  { code: "HC-01", name: "Jet Black", note: "Always, for everyone", bg: "#18191C", fg: "#EDEDED" },
  { code: "HC-02", name: "Espresso", note: "Soft dark brown", bg: "#2A1A14", fg: "#F3E8E2" },
  { code: "HC-03", name: "Chestnut", note: "Warm & rooted", bg: "#5A3824", fg: "#F6ECE2" },
  { code: "HC-04", name: "Auburn", note: "A little fire", bg: "#6E2E24", fg: "#F8E9E6" },
  { code: "HC-05", name: "Honey", note: "Sun-warm blonde", bg: "#B07A3C", fg: "#2A1C0C", light: true },
  { code: "HC-06", name: "Ash Blonde", note: "Cool & modern", bg: "#C9B48F", fg: "#2E2718", light: true },
  { code: "HC-07", name: "Platinum", note: "Statement light", bg: "#E4DCCB", fg: "#3A3528", light: true },
  { code: "HC-08", name: "Silver", note: "Own it", bg: "#B9B9BE", fg: "#26262A", light: true },
];

export function Colours() {
  return (
    <section className="v5wrap v5-section v5-stack-48">
      <div className="v5-rowhead">
        <div className="v5-stack-18" style={{ maxWidth: 760 }}>
          <span className="v5-eyebrow v5-muted">The Colours</span>
          <h2 className="v5-h2">Your shade, matched to you.</h2>
        </div>
        <p className="v5-rowhead-note v5-muted">
          From jet to platinum, with rooted blends and custom tones in between. Pick a direction — we
          colour the rest to you by hand.
        </p>
      </div>
      <div className="v5-swatches">
        {SHADES.map((s) => (
          <Link
            key={s.code}
            href="/fashion"
            className={`v5-tile v5-swatch${s.light ? " light" : ""}`}
            style={{ background: s.bg, color: s.fg }}
          >
            <span className="v5-lift v5-swatch-tex" />
            <span className="v5-swatch-top v5tnum">
              <span>{s.code}</span>
              <span>Shop →</span>
            </span>
            <span className="v5-swatch-name">
              <b>{s.name}</b>
              <span>{s.note}</span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}

/* ---------------- Collection ---------------- */
const BIG = [
  { href: "/medical", img: "/images/coll-medical-v5.jpg", alt: "A woman with a shoulder-length brown medical wig, smiling softly at home", name: "Medical & Hair Loss Support", pos: "55% 28%", grow: 7 },
  { href: "/fashion", img: "/images/fashion-burgundy.jpg", alt: "Burgundy body-wave fashion wig", name: "Fashion & Personal Style", pos: "50% 20%", grow: 5 },
];
// Medical, Toppers and Fashion photos chosen by Bimpe (14 Dec 2026). `pos` keeps
// each face in frame when the portrait is cropped to a square.
const SMALL = [
  { href: "/medical", img: "/images/coll-medical-2026-12.jpg", alt: "A smiling woman wearing long, dark brown wavy hair with soft highlights", name: "Medical wigs", pos: "50% 22%" },
  { href: "/toppers", img: "/images/coll-toppers-2026-12.jpg", alt: "A smiling woman with long, blonde, beach-wave hair", name: "Toppers", pos: "50% 22%" },
  { href: "/fashion", img: "/images/coll-fashion-2026-12.jpg", alt: "A woman with long, glossy brown-to-auburn wavy hair", name: "Fashion wigs", pos: "50% 18%" },
  { href: "/builder", img: "/images/coll-custom.jpg", alt: "Custom wig on a mannequin beside the model wearing it", name: "Custom" }

  ];

export function Collection() {
  return (
    <section id="collection" className="v5wrap v5wide v5-collection" aria-labelledby="collection-title">
      <div className="v5-rowhead v5-coll-head">
        <div className="v5-stack-18" style={{ maxWidth: 760 }}>
          <span className="v5-eyebrow v5-muted">Shop by what brought you here</span>
          <h2 id="collection-title" className="v5-h2">Explore the Collections</h2>
        </div>
        <Link href="/shop" className="v5ul v5-textlink v5-inline-icon">
          All collections <Arrow />
        </Link>
      </div>
      <div className="v5-coll-big">
        {BIG.map((c) => (
          <Link key={c.name} href={c.href} className="v5-tile v5-coll-card" style={{ flexGrow: c.grow }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="v5-lift" src={c.img} alt={c.alt} style={{ objectPosition: c.pos }} loading="lazy" />
            <span className="v5-coll-label">
              <span>
                <span className="v5-coll-kicker">Collection</span>
                <span className="v5-coll-name v5-coll-name-long">{c.name}</span>
              </span>
              <span className="v5-arrowdot v5-arrowdot-lg">
                <HugeiconsIcon icon={ArrowUpRight01Icon} size={22} strokeWidth={1.5} />
              </span>
            </span>
          </Link>
        ))}
      </div>
      <div className="v5-coll-small">
        {SMALL.map((c) => (
          <Link key={c.name} href={c.href} className="v5-tile v5-coll-sq">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="v5-lift" src={c.img} alt={c.alt} loading="lazy" style={"pos" in c && c.pos ? { objectPosition: c.pos } : undefined} />
            <span className="v5-pill">{c.name}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}

/* ---------------- Find my hair ---------------- */
export function FindMyHair() {
  return (
    <section className="v5-band v5-band-paper2">
      <div className="v5wrap v5-section v5-split">
        <div className="v5-split-copy">
          <span className="v5-eyebrow v5-muted">Find my hair</span>
          <h2 className="v5-h2-md">Not sure where to start?</h2>
          <p className="v5-body v5-muted">
            First wig, or just after a better fit? Answer a few gentle questions and we&apos;ll point
            you to the pieces made for you — no pressure, and no wrong answers.
          </p>
          <ol className="v5-steps">
            <li><span className="v5tnum">01</span>Tell us what you&apos;re looking for</li>
            <li><span className="v5tnum">02</span>See the pieces matched to you</li>
            <li><span className="v5tnum">03</span>Talk it through, only if you&apos;d like</li>
          </ol>
          <div className="v5-actions">
            <Link className="v5btn v5btn-ink" href="/guide">
              Take the one-minute guide <Arrow />
            </Link>
            <Link className="v5ul v5-textlink" href="/booking">
              Book a free consultation
            </Link>
          </div>
        </div>
        <figure className="v5-figure" style={{ aspectRatio: "5 / 4" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/guide-band-consult.jpg" alt="A consultation at the Bimz studio" loading="lazy" />
        </figure>
      </div>
    </section>
  );
}

/* ---------------- Medical support ---------------- */
const CARE = [
  "Private, unhurried appointments",
  "Comfort-first cap constructions",
  "Guidance on insurance & FSA/HSA",
  "Ongoing fit & care support",
];

export function MedicalSupport() {
  return (
    <section className="v5-band v5-band-paper3">
      <div className="v5wrap v5-section v5-split">
        <figure className="v5-figure v5-figure-portrait v5-order-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/medical-band-2k.jpg" alt="A medical wig fitting" loading="lazy" />
        </figure>
        <div className="v5-split-copy">
          <span className="v5-eyebrow v5-muted">Medical &amp; hair-loss support</span>
          <h2 className="v5-h2-md">Care that feels like care.</h2>
          <p className="v5-body v5-muted2">
            Alopecia, chemotherapy, thinning — whatever brought you here, you&apos;ll be met with
            discretion, patience and beautiful options, never a clinical experience.
          </p>
          <ul className="v5-dotlist">
            {CARE.map((c) => (
              <li key={c}>
                <span className="v5-dot v5-dot-accent" />
                {c}
              </li>
            ))}
          </ul>
          <div className="v5-actions">
            <Link className="v5btn v5btn-ink" href="/medical-support">
              Explore medical support <Arrow />
            </Link>
            <Link className="v5ul v5-textlink" href="/policies/insurance-guide">
              Insurance &amp; Medicaid
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------------- The Cap Lab ---------------- */
const CAPS = [
  { icon: Shield01Icon, base: "Lace front", looks: "A seamless, natural hairline", best: "Daily wear, off-the-face styles", care: "Gentle wash; condition mid-lengths to ends" },
  { icon: ViewIcon, base: "Full lace", looks: "Parts and lifts anywhere, like scalp", best: "Updos, ponytails, total versatility", care: "Handle the lace with care; store on a form" },
  { icon: FavouriteIcon, base: "Mono top", looks: "A soft, realistic crown & parting", best: "Sensitive scalps, medical hair loss", care: "Soft brush; avoid high direct heat" },
  { icon: SparklesIcon, base: "Classic / wefted", looks: "Full, bouncy volume", best: "First wigs, budget-friendly sets", care: "Easy care; wash and air-dry on a stand" },
];

export function CapLab() {
  return (
    <section id="caps" className="v5wrap v5-section v5-caplab">
      <div className="v5-caplab-copy">
        <span className="v5-eyebrow v5-muted">The Cap Lab</span>
        <h2 className="v5-h2-md">Know what you&apos;re wearing.</h2>
        <p className="v5-muted">
          The cap decides everything — how it sits, how it breathes, how invisible the hairline looks.
          Here&apos;s how the four bases compare, in plain terms.
        </p>
        <Link className="v5ul v5-textlink" href="/consult">
          Not sure? We&apos;ll guide you at your consultation →
        </Link>
      </div>
      <div className="v5-table-wrap">
        <table className="v5-table">
          <thead>
            <tr>
              <th scope="col">Base</th>
              <th scope="col">Looks like</th>
              <th scope="col">Best for</th>
              <th scope="col">Care</th>
            </tr>
          </thead>
          <tbody>
            {CAPS.map((c) => (
              <tr key={c.base}>
                <th scope="row">
                  <span>
                    <HugeiconsIcon icon={c.icon} size={22} strokeWidth={1.5} />
                    {c.base}
                  </span>
                </th>
                <td>{c.looks}</td>
                <td>{c.best}</td>
                <td>{c.care}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/* ---------------- Trust line (one slim line under the collections) ---------------- */
export function TrustLine() {
  return (
    <section aria-label="Our promise" className="v5wrap v5wide v5-trustline">
      <p>
        <span>100% human hair</span>
        <span aria-hidden="true" className="v5-dot" />
        <span>Comfort-first fit</span>
        <span aria-hidden="true" className="v5-dot" />
        <span>One-on-one guidance</span>
      </p>
    </section>
  );
}

/* ---------------- Fitting teaser (full journey lives on /consult) ---------------- */
export function FittingTeaser() {
  return (
    <section className="v5wrap v5-section v5-teaser" aria-labelledby="teaser-title">
      <div className="v5-stack-18">
        <span className="v5-eyebrow v5-muted">Your first fitting</span>
        <h2 id="teaser-title" className="v5-h2-sm">From hello to the reveal, in five unhurried steps.</h2>
      </div>
      <ol className="v5-teaser-steps">
        {MOMENTS.map((m) => (
          <li key={m.n}>
            <span className="v5tnum">{m.n}</span>
            {m.t}
          </li>
        ))}
      </ol>
      <Link className="v5ul v5-textlink v5-inline-icon" href="/consult#fitting">
        See how a fitting works <Arrow />
      </Link>
    </section>
  );
}
