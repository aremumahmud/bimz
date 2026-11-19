import Link from "next/link";

const ITEMS = [
  { href: "/fashion", img: "/images/coll-wigs.jpg", alt: "Extra-long body-wave wig", n: "Wigs", m: "Short · Mid · Long · Extra long" },
  { href: "/fashion?c=Toppers#fash-shop", img: "/images/coll-toppers.jpg", alt: "Mid-length wavy hair", n: "Hair Toppers", m: "Volume & partial coverage" },
  { href: "/builder", img: "/images/coll-custom.jpg", alt: "Custom wig on a mannequin beside the model wearing it", n: "Custom Wigs", m: "Built to your details" },
  { href: "/medical", img: "/images/coll-medical.jpg", alt: "Dark brown straight medical wig on a mannequin", n: "Medical Wigs", m: "Comfort-first constructions" },
];

export default function Collections() {
  return (
    <div className="wrap section">
      <div className="section-head left">
        <div>
          <div className="eyebrow">Shop the collection</div>
          <h2>Find it your way</h2>
        </div>
        <Link href="/fashion">Shop all hair →</Link>
      </div>
      <div className="collections">
        {ITEMS.map((it) => (
          <Link className="coll" href={it.href} key={it.n}>
            <div className="pic">
              <img src={it.img} alt={it.alt} />
            </div>
            <span className="n">{it.n}</span>
            <span className="m">{it.m}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
