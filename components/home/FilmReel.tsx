"use client";

import { useState } from "react";

// ── Edit this list: paste a YouTube link for each clip. Thumbnails + player
//    are derived automatically. Add/remove items freely. ──────────────────
const FILMS: { url: string; caption: string; meta: string }[] = [
  { url: "https://www.youtube.com/shorts/7LNPVa7iDfU", caption: "A fitting in the Frisco studio", meta: "Short" },
  { url: "https://www.youtube.com/shorts/i_2Xma5h7c0", caption: "From mannequin to mirror", meta: "Short" },
  { url: "https://www.youtube.com/shorts/KEnPRJW4J0A", caption: "Extra-long body wave, styled", meta: "Short" },
  { url: "https://www.youtube.com/shorts/fCBT9llOIpQ", caption: "A client's story", meta: "Short" },
  { url: "https://www.youtube.com/shorts/1A43UedmkFI", caption: "Caring for a short piece", meta: "Short" },
  { url: "https://www.youtube.com/shorts/XH5KcgCb0og", caption: "Comfort-first caps, explained", meta: "Short" },
  { url: "https://www.youtube.com/shorts/RUY1A3M1cvM", caption: "Colour and highlights", meta: "Short" },
  { url: "https://www.youtube.com/shorts/VgxVsRT8NtE", caption: "Styled and ready", meta: "Short" },
];

function ytId(url: string): string | null {
  const m = url.match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([A-Za-z0-9_-]{11})/);
  return m ? m[1] : null;
}
// Shorts are vertical — oardefault keeps the original (portrait) crop; fall back to hq.
const thumb = (id: string) => `https://img.youtube.com/vi/${id}/oardefault.jpg`;
const thumbFallback = (id: string) => `https://img.youtube.com/vi/${id}/hqdefault.jpg`;

export default function FilmReel() {
  const [active, setActive] = useState<string | null>(null);
  // Duplicate the list so the marquee scrolls seamlessly.
  const loop = [...FILMS, ...FILMS];

  return (
    <>
      <div className="wrap reel">
        <div className="head">
          <div>
            <div className="eyebrow">Watch</div>
            <h2>Bimz, on film.</h2>
          </div>
          <p>Real studio, fitting and client videos — the reel scrolls on its own and pauses when you hover.</p>
        </div>
      </div>
      <div className="marquee" style={{ marginBottom: 0 }}>
        <div className="track">
          {loop.map((f, i) => {
            const id = ytId(f.url);
            return (
              <button
                type="button"
                className="vid"
                key={i}
                onClick={() => (id ? setActive(id) : window.open(f.url, "_blank"))}
                aria-label={`Play: ${f.caption}`}
              >
                {id ? (
                  <img
                    src={thumb(id)}
                    alt=""
                    loading="lazy"
                    onError={(e) => {
                      if (!e.currentTarget.dataset.fb) {
                        e.currentTarget.dataset.fb = "1";
                        e.currentTarget.src = thumbFallback(id);
                      }
                    }}
                  />
                ) : (
                  <span className="vid-ph" />
                )}
                <span className="play"><i /></span>
                <span className="cap">{f.caption}<span>{f.meta}</span></span>
              </button>
            );
          })}
        </div>
      </div>

      {active ? (
        <div className="film-lightbox" role="dialog" aria-modal="true" onClick={() => setActive(null)}>
          <button className="film-lightbox-close" onClick={() => setActive(null)} aria-label="Close">✕</button>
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
    </>
  );
}
