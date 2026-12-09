import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowRight02Icon } from "@hugeicons/core-free-icons";
import ShopHero, { ShopConsultBand } from "@/components/shop/ShopHero";
import { CapLab } from "@/components/v5/HomeStory";
import { Footer } from "@/components/v5/HomeClose";

export const metadata = { title: "Size & Fit — Bimz Hair" };

/* Size & Fit — measuring guide, cap sizes, and "Know what you're wearing"
   (the cap comparison moved here from the home page). Linked from every
   product page. Cap sizes match the custom wig builder. */

const STEPS = [
  { t: "Circumference", b: "Around the hairline: front hairline → behind the ear → nape → behind the other ear → back to the front." },
  { t: "Front to nape", b: "From the centre of your front hairline straight back over the crown to the nape." },
  { t: "Ear to ear", b: "Across the top of the head, from the top of one ear to the top of the other." },
  { t: "Temple to temple", b: "Around the back of the head, from temple to temple." },
];

const SIZES = [
  { size: "X-Small", circ: '20.5"' },
  { size: "Small", circ: '21.5"' },
  { size: "Medium", circ: '22.5"' },
  { size: "Large", circ: '23.5"' },
];

export default function Page() {
  return (
    <section className="view v5page">
      <ShopHero
        crumb="Size & Fit"
        eyebrow="Size & Fit"
        title="Find your fit."
        lede="Four quick measurements with a soft tape and you'll know your cap size. Not sure? We'll measure you at your consultation, in the studio or by video."
      />

      <section className="v5wrap v5-section v5-fit">
        <div className="v5-fit-steps">
          <span className="v5-eyebrow v5-muted">How to measure</span>
          <h2 className="v5-h2-sm">Four measurements.</h2>
          <ol>
            {STEPS.map((s, i) => (
              <li key={s.t}>
                <span className="v5tnum">{String(i + 1).padStart(2, "0")}</span>
                <span>
                  <b>{s.t}</b>
                  {s.b}
                </span>
              </li>
            ))}
          </ol>
          <p className="v5-fit-tip">
            <b>Tip:</b> measure over flat, unstyled hair or a wig cap, and round to the nearest quarter inch.
          </p>
        </div>
        <div className="v5-fit-sizes">
          <span className="v5-eyebrow v5-muted">Cap sizes</span>
          <div className="v5-table-wrap">
            <table className="v5-table">
              <thead>
                <tr>
                  <th scope="col">Cap size</th>
                  <th scope="col">Head circumference</th>
                </tr>
              </thead>
              <tbody>
                {SIZES.map((s) => (
                  <tr key={s.size}>
                    <th scope="row">{s.size}</th>
                    <td className="v5tnum">{s.circ}</td>
                  </tr>
                ))}
                <tr>
                  <th scope="row">Custom</th>
                  <td>Measured to you at your fitting, any size and shape</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="v5-fit-tip">
            <b>Between sizes?</b> Choose the smaller size for a snug, secure fit, or book a fitting and we&apos;ll adjust the cap for you.
          </p>
          <div className="v5-actions">
            <Link className="v5btn v5btn-ink" href="/consult">
              Let us measure you <HugeiconsIcon icon={ArrowRight02Icon} size={18} strokeWidth={1.5} />
            </Link>
            <Link className="v5ul v5-textlink" href="/builder">
              Use my size in the custom builder
            </Link>
          </div>
        </div>
      </section>

      <CapLab />
      <ShopConsultBand medical={false} />
      <Footer />
    </section>
  );
}
