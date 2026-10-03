"use client";

import { useEffect, useRef } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { QuoteDownIcon, ArrowLeft01Icon, ArrowRight01Icon } from "@hugeicons/core-free-icons";

type Review = { quote: string; name: string; context: string; accent?: boolean };

const REVIEWS: Review[] = [
  {
    quote: "A real Bimz client's words will go here, in her own voice — about how it felt to find the right piece.",
    name: "Maya Ellison",
    context: "Frisco, TX",
    accent: true,
  },
  {
    quote: "About the fitting, and how the piece felt the very first time she wore it out.",
    name: "Priya Nair",
    context: "Austin, TX · Virtual",
  },
  {
    quote: "A medical-support client, if she is happy to share her story with us.",
    name: "Danielle Brooks",
    context: "Plano, TX · Medical",
  },
  {
    quote: "About a custom build, and the guidance she had along the way.",
    name: "Sofia Moreno",
    context: "Dallas, TX · Custom",
  },
  {
    quote: "A returning client, years in — still coming back, still cared for.",
    name: "Grace Whitfield",
    context: "Fort Worth, TX",
  },
  {
    quote: "A topper client on the volume, the confidence, and how natural it looks.",
    name: "Amara Okafor",
    context: "Houston, TX · Topper",
  },
];

function initials(name: string) {
  return name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export default function Reviews() {
  const trackRef = useRef<HTMLDivElement>(null);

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
            <blockquote>{r.quote}</blockquote>
            <figcaption className="t-person">
              <span className="t-avatar" aria-hidden="true">
                {initials(r.name)}
              </span>
              <span className="t-meta">
                <b>{r.name}</b>
                <span>{r.context}</span>
              </span>
            </figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}
