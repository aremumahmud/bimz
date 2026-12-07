"use client";

import { useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { PlayIcon } from "@hugeicons/core-free-icons";

/* "Bimz, on film." — canvas design (dark band, auto-scrolling reel that pauses
   on hover) with the real YouTube Shorts and in-page lightbox player. */

const FILMS: { id: string; caption: string }[] = [
  { id: "7LNPVa7iDfU", caption: "A fitting in the Frisco studio" },
  { id: "i_2Xma5h7c0", caption: "From mannequin to mirror" },
  { id: "KEnPRJW4J0A", caption: "Extra-long body wave, styled" },
  { id: "fCBT9llOIpQ", caption: "A client's story" },
  { id: "1A43UedmkFI", caption: "Caring for a short piece" },
  { id: "XH5KcgCb0og", caption: "Comfort-first caps, explained" },
  { id: "RUY1A3M1cvM", caption: "Colour and highlights" },
  { id: "VgxVsRT8NtE", caption: "Styled and ready" },
];

export default function Film() {
  const [active, setActive] = useState<string | null>(null);
  const loop = [...FILMS, ...FILMS];

  return (
    <section id="film" className="v5-dark v5-film">
      <div className="v5wrap v5-film-head">
        <div className="v5-rowhead">
          <div className="v5-stack-18">
            <span className="v5-eyebrow v5-accent">Watch</span>
            <h2 className="v5-h2-sm" style={{ color: "#fff" }}>
              Bimz, on film.
            </h2>
          </div>
          <p className="v5-rowhead-note v5-on2">
            Real studio, fitting and client films — the reel scrolls on its own and pauses when you
            hover.
          </p>
        </div>
      </div>
      <div className="v5-tickwrap v5-film-reel">
        <div className="v5-ticker v5-ticker-slow">
          {loop.map((f, i) => {
            const dup = i >= FILMS.length;
            return (
              <button
                type="button"
                key={i}
                className="v5-tile v5-reel"
                onClick={() => setActive(f.id)}
                aria-label={`Play: ${f.caption}`}
                aria-hidden={dup || undefined}
                tabIndex={dup ? -1 : undefined}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  className="v5-lift"
                  src={`https://img.youtube.com/vi/${f.id}/oardefault.jpg`}
                  alt=""
                  loading="lazy"
                  onError={(e) => {
                    if (!e.currentTarget.dataset.fb) {
                      e.currentTarget.dataset.fb = "1";
                      e.currentTarget.src = `https://img.youtube.com/vi/${f.id}/hqdefault.jpg`;
                    }
                  }}
                />
                <span className="v5-reel-play">
                  <HugeiconsIcon icon={PlayIcon} size={22} strokeWidth={1.5} />
                </span>
                <span className="v5-reel-cap">
                  {f.caption}
                  <span>Short</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {active ? (
        <div className="film-lightbox" role="dialog" aria-modal="true" onClick={() => setActive(null)}>
          <button className="film-lightbox-close" onClick={() => setActive(null)} aria-label="Close">
            ✕
          </button>
          <div className="film-lightbox-frame" onClick={(e) => e.stopPropagation()}>
            <iframe
              src={`https://www.youtube.com/embed/${active}?autoplay=1&rel=0`}
              title="Bimz Hair film"
              allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
              allowFullScreen
            />
          </div>
        </div>
      ) : null}
    </section>
  );
}
