"use client";

import { useRef } from "react";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowLeft01Icon, ArrowRight01Icon, ArrowRight02Icon } from "@hugeicons/core-free-icons";

/* Home — client reviews (v5). Left: the summary (average, count). Right: the
   newest review as a large featured quote, then the rest in a calm scrolling
   row. Only staff-published reviews are passed in. */

export type Review = { quote: string; name: string; context: string; rating?: number; image?: string | null; accent?: boolean };

const initials = (name: string) => name.split(/\s+/).filter(Boolean).map((w) => w[0]).join("").slice(0, 2).toUpperCase();

function Stars({ value, size = "sm" }: { value: number; size?: "sm" | "lg" }) {
  const full = Math.round(value);
  return (
    <span className={`v5-rv-stars ${size}`} role="img" aria-label={`${value.toFixed(1)} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => <span key={i} className={i <= full ? "on" : ""} aria-hidden="true">★</span>)}
    </span>
  );
}

function Person({ r }: { r: Review }) {
  return (
    <figcaption className="v5-rv-person">
      {r.image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <span className="v5-rv-avatar img" aria-hidden="true"><img src={r.image} alt="" /></span>
      ) : (
        <span className="v5-rv-avatar" aria-hidden="true">{initials(r.name) || "B"}</span>
      )}
      <span>
        <b>{r.name}</b>
        <small>{r.context || "Bimz client"}</small>
      </span>
    </figcaption>
  );
}

export default function Reviews({ items, average, count }: { items: Review[]; average: number | null; count: number }) {
  const rowRef = useRef<HTMLDivElement>(null);
  const [featured, ...rest] = items;
  const scroll = (dir: 1 | -1) => {
    const el = rowRef.current;
    if (!el) return;
    const card = el.querySelector<HTMLElement>(".v5-rv-card");
    el.scrollBy({ left: dir * ((card?.offsetWidth ?? el.clientWidth * 0.8) + 16), behavior: "smooth" });
  };

  return (
    <section className="v5wrap v5wide v5-section v5-rv" id="reviews" aria-labelledby="v5-rv-title">
      <div className="v5-rv-grid">
        <div className="v5-rv-summary">
          <span className="v5-eyebrow v5-muted">Real people. Real stories.</span>
          <h2 id="v5-rv-title" className="v5-h2-sm">What clients say.</h2>
          {average ? (
            <div className="v5-rv-score">
              <b>{average.toFixed(1)}</b>
              <span>
                <Stars value={average} size="lg" />
                <small>from {count} {count === 1 ? "review" : "reviews"}</small>
              </span>
            </div>
          ) : null}
          <p className="v5-body v5-muted">Every review comes from a client we&apos;ve fitted — in the Frisco or Oakville studio, or by video.</p>
          <Link href="/consult" className="v5ul v5-textlink v5-inline-icon">
            Book your consultation <HugeiconsIcon icon={ArrowRight02Icon} size={18} strokeWidth={1.5} />
          </Link>
        </div>

        <div className="v5-rv-main">
          <figure className="v5-rv-featured">
            <span className="v5-rv-mark" aria-hidden="true">“</span>
            {featured.rating ? <Stars value={featured.rating} /> : null}
            <blockquote>{featured.quote}</blockquote>
            <Person r={featured} />
          </figure>

          {rest.length ? (
            <>
              <div className="v5-rv-row" ref={rowRef}>
                {rest.map((r, i) => (
                  <figure className="v5-rv-card" key={i}>
                    {r.rating ? <Stars value={r.rating} /> : null}
                    <blockquote>{r.quote}</blockquote>
                    <Person r={r} />
                  </figure>
                ))}
              </div>
              {rest.length > 2 ? (
                <div className="v5-rv-nav">
                  <button type="button" aria-label="Previous reviews" onClick={() => scroll(-1)}><HugeiconsIcon icon={ArrowLeft01Icon} size={18} strokeWidth={2} /></button>
                  <button type="button" aria-label="More reviews" onClick={() => scroll(1)}><HugeiconsIcon icon={ArrowRight01Icon} size={18} strokeWidth={2} /></button>
                </div>
              ) : null}
            </>
          ) : null}
        </div>
      </div>
    </section>
  );
}
