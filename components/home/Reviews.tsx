"use client";

import { useEffect, useRef } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { QuoteDownIcon, ArrowLeft01Icon, ArrowRight01Icon } from "@hugeicons/core-free-icons";

export type Review = { quote: string; name: string; context: string; rating?: number; image?: string | null; accent?: boolean };

function initials(name: string) {
  return name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export default function Reviews({ items }: { items: Review[] }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const REVIEWS = items;

  const scrollByCard = (dir: 1 | -1) => {
    const el = trackRef.current;
    if (!el) return;
    const card = el.querySelector<HTMLElement>(".tcard");
    const gap = 22;
    const amount = card ? card.getBoundingClientRect().width + gap : el.clientWidth * 0.8;
    el.scrollBy({ left: dir * amount, behavior: "smooth" });
  };

  // Auto-scroll through the reviews; pause on hover/touch.
  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    let paused = false;
    const pause = () => (paused = true);
    const resume = () => (paused = false);
    el.addEventListener("mouseenter", pause);
    el.addEventListener("mouseleave", resume);
    el.addEventListener("touchstart", pause, { passive: true });
    const id = window.setInterval(() => {
      if (paused) return;
      const nearEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 8;
      if (nearEnd) el.scrollTo({ left: 0, behavior: "smooth" });
      else scrollByCard(1);
    }, 3800);
    return () => {
      window.clearInterval(id);
      el.removeEventListener("mouseenter", pause);
      el.removeEventListener("mouseleave", resume);
      el.removeEventListener("touchstart", pause);
    };
  }, []);

  return (
    <div className="wrap section" id="reviews">
      <div className="t-head">
        <div>
          <div className="eyebrow">Real people. Beautiful stories.</div>
          <h2>What clients say</h2>
        </div>
        <div className="t-controls">
          <button type="button" className="t-nav" aria-label="Previous testimonials" onClick={() => scrollByCard(-1)}>
            <HugeiconsIcon icon={ArrowLeft01Icon} size={20} strokeWidth={2} />
          </button>
          <button type="button" className="t-nav" aria-label="Next testimonials" onClick={() => scrollByCard(1)}>
            <HugeiconsIcon icon={ArrowRight01Icon} size={20} strokeWidth={2} />
          </button>
        </div>
      </div>

      <div className="tcarousel-track" ref={trackRef}>
        {REVIEWS.map((r, i) => (
          <figure className="tcard" key={i}>
            <span className="t-mark" aria-hidden="true">
              <HugeiconsIcon icon={QuoteDownIcon} size={40} strokeWidth={1.5} />
            </span>
            {r.rating ? <span className="t-stars" aria-label={`${r.rating} out of 5`}>{"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)}</span> : null}
            <blockquote>{r.quote}</blockquote>
            <figcaption className="t-person">
              {r.image ? (
                <span className="t-avatar t-avatar-img" aria-hidden="true"><img src={r.image} alt="" /></span>
              ) : (
                <span className="t-avatar" aria-hidden="true">{initials(r.name)}</span>
              )}
              <span className="t-meta">
                <b>{r.name}</b>
                {r.context ? <span>{r.context}</span> : null}
              </span>
            </figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}
