"use client";

import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowRight02Icon } from "@hugeicons/core-free-icons";
import Masthead from "@/components/v5/Masthead";

/* v5 home masthead — a port of the "v5" frame from the Bimz design canvas:
   announcement bar + white-logo header + editorial headline, all sitting on the
   approved trio photo, shown uncropped (full width, top-anchored) under a light
   plum scrim, closed by the journey line. On the home page AppChrome skips its
   shared topline/header; the announcement bar + header come from <Masthead />. */

const JOURNEY = ["Consult", "Match", "Fit", "Colour & cut", "The mirror"];

export default function HomeHero() {
  return (
    <section className="v5hero">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        className="v5hero-img"
        src="/images/hero-trio-v5.jpg"
        alt=""
        aria-hidden="true"
        fetchPriority="high"
      />
      <div className="v5hero-scrim" aria-hidden="true" />

      <Masthead />

      <div className="v5wrap v5hero-body">
        <div className="v5hero-copy">
          <span className="v5eyebrow">The Bimz Journal · Nº 001</span>
          <h1 className="v5h1">
            Your Hair,
            <br />
            Your Glory.
          </h1>
          <p className="v5lede">
            Human-hair wigs, toppers and custom pieces for hair loss and for the pure joy of it —
            fitted one-on-one by someone who listens before she measures.
          </p>
        </div>
        <div className="v5hero-ctas">
          <Link className="v5btn v5btn-light" href="/fashion">
            Shop wigs &amp; toppers
            <span className="v5arrowdot">
              <HugeiconsIcon icon={ArrowRight02Icon} size={18} strokeWidth={1.5} />
            </span>
          </Link>
          <Link className="v5btn v5btn-ghost" href="/consult">
            Book a consultation
            <HugeiconsIcon icon={ArrowRight02Icon} size={18} strokeWidth={1.5} />
          </Link>
        </div>
      </div>

      <div className="v5wrap v5journey" aria-hidden="true">
        <svg viewBox="0 0 1200 60" preserveAspectRatio="none">
          <path
            d="M0,38 C60,38 90,38 150,38 C210,38 230,14 290,14 C350,14 360,46 420,46 C480,46 500,22 560,22 C620,22 640,40 720,40 C800,40 820,18 900,18 C980,18 1000,42 1080,42 C1140,42 1160,38 1200,38"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        <div className="v5journey-steps">
          {JOURNEY.map((s) => (
            <span key={s}>{s}</span>
          ))}
        </div>
      </div>
    </section>
  );
}
