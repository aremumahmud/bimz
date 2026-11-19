import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowUpRight01Icon, HealthIcon, FavouriteIcon, Store01Icon, SparklesIcon } from "@hugeicons/core-free-icons";
import GuideQuiz from "@/components/guide/GuideQuiz";
import { getProductsByCategory } from "@/lib/catalog";

const REASSURE = [
  { icon: FavouriteIcon, label: "Compassionate, judgment-free support" },
  { icon: SparklesIcon, label: "Personalised recommendations" },
  { icon: HealthIcon, label: "In-person or virtual appointments" },
];

export default async function GuideView() {
  // Feature REAL medical products so the links always resolve (no invented handles
  // that 404). Shows what's actually in the medical collection, up to four, and
  // fills out automatically as more are designated medical.
  const meds = await getProductsByCategory("medical").catch(() => []);
  const featured = meds
    .filter((p) => p.availableForSale !== false)
    .slice(0, 4)
    .map((p) => ({ href: `/product/${p.slug}`, img: p.images[0] || "/images/img-003.jpg", n: p.name, m: "Possible match" }));

  return (
    <section className="view">
      <div className="wrap gqx-intro">
        <div className="crumb">
          <Link href="/">Home</Link> &nbsp;/&nbsp; Find My Hair
        </div>
        <div className="eyebrow">Find My Hair</div>
        <h1>A few gentle questions. A more confident you.</h1>
        <p>
          Tell us a little about what you&apos;re looking for and we&apos;ll point you to the right
          place — everyday luxury or hair-loss support, in about a minute.
        </p>
      </div>

      <div className="wrap gqx-layout">
        <GuideQuiz />

        <aside className="gqx-aside">
          <div className="gqx-aside-media">
            <img src="/images/guide-band.jpg" alt="A consultation at the Bimz studio" />
          </div>
          <div className="gqx-aside-body">
            <h3>Prefer a real conversation?</h3>
            <p>
              Our team is here to listen and help you find the right piece — in our Frisco studio or
              virtually, whatever feels best.
            </p>
            <ul>
              {REASSURE.map((r) => (
                <li key={r.label}>
                  <span aria-hidden="true">
                    <HugeiconsIcon icon={r.icon} size={16} strokeWidth={1.7} />
                  </span>
                  {r.label}
                </li>
              ))}
            </ul>
            <Link className="gqx-aside-btn" href="/booking">
              Book a personal consultation
              <HugeiconsIcon icon={ArrowUpRight01Icon} size={15} strokeWidth={2} />
            </Link>
            <span className="script">You&apos;re in good hands ♡</span>
          </div>
        </aside>
      </div>

      {featured.length > 0 ? (
        <div className="wrap section">
          <div className="section-head left">
            <div>
              <div className="eyebrow">Featured solutions</div>
              <h2>Pieces our clients start with</h2>
            </div>
            <Link href="/medical#med-shop" className="gqx-viewall">
              View all medical wigs
              <HugeiconsIcon icon={ArrowUpRight01Icon} size={15} strokeWidth={2} />
            </Link>
          </div>
          <div className="gqx-featured">
            {featured.map((f) => (
              <Link className="gqx-feat" href={f.href} key={f.href}>
                <div className="gqx-feat-media">
                  <img src={f.img} alt={f.n} />
                  <span className="gqx-feat-badge" aria-hidden="true">
                    <HugeiconsIcon icon={Store01Icon} size={16} strokeWidth={1.7} />
                  </span>
                </div>
                <span className="gqx-feat-n">{f.n}</span>
                <span className="gqx-feat-m">{f.m}</span>
              </Link>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
}
