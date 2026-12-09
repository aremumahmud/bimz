"use client";

import { colourOf, skinSwatch, type Selections } from "@/lib/wigBuilderLegacy";
import type { RenderState } from "@/components/builder/useWigRender";

const TEX = {
  "Silky straight": { amp: 0, wl: 100 },
  "Yaki straight": { amp: 1.5, wl: 90 },
  "Kinky straight": { amp: 2.5, wl: 22 },
  "Body wave": { amp: 7, wl: 78 },
  "Deep wave": { amp: 10, wl: 46 },
  Curly: { amp: 13, wl: 30 },
} as const;

function strandPath(x: number, topY: number, bottomY: number, amp: number, wl: number, phase: number) {
  let d = `M ${x} ${topY}`;
  for (let y = topY; y <= bottomY; y += 6) {
    const dx = amp === 0 ? 0 : amp * Math.sin((y - topY) / wl * Math.PI * 2 + phase);
    d += ` L ${(x + dx).toFixed(1)} ${y}`;
  }
  return d;
}

export default function WigPreview({ s, render }: { s: Selections; render?: RenderState }) {
  const col = colourOf(s.colour);
  const skin = skinSwatch(s.skinTone);
  const { amp, wl } = TEX[s.texture];

  // length 8 -> ends near chin (196); 30 -> near bottom (444)
  const bottomY = 196 + ((s.lengthInches - 8) / 22) * 248;

  const N = 24;
  const strands = Array.from({ length: N }, (_, i) => {
    const t = i / (N - 1);
    const x = 74 + t * 152; // 74..226
    const edge = Math.abs(t - 0.5) * 2; // 0 center .. 1 edges
    const topY = 150 - edge * 6;
    const b = bottomY - edge * 22; // sides a touch shorter
    const phase = i * 0.7;

    // colour of this strand based on highlight mode
    let stroke = col.swatch;
    let grad = false;
    if (s.highlights === "Subtle" && i % 5 === 2) stroke = col.light;
    else if (s.highlights === "Money piece" && (i === Math.floor(N * 0.36) || i === Math.floor(N * 0.64))) stroke = col.light;
    else if (s.highlights === "Balayage") grad = true;
    else if (i % 2 === 0) stroke = col.light; // subtle dimension

    return { x, topY, b, phase, stroke, grad, key: i };
  });

  const hasImage = Boolean(render?.url);

  return (
    <div className="wpv" role="img" aria-label={`Preview: ${s.colour} ${s.texture} ${s.lengthInches} inch wig`}>
      {hasImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="wpv-img" src={render!.url as string} alt={`${s.colour} ${s.texture} wig, ${s.lengthInches}"`} />
      ) : (
      <svg viewBox="0 0 300 470" className="wpv-svg">
        <defs>
          <linearGradient id="wpv-bg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#F3EEE9" />
            <stop offset="1" stopColor="#EBDFE0" />
          </linearGradient>
          <linearGradient id="wpv-bal" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={col.swatch} />
            <stop offset="0.55" stopColor={col.swatch} />
            <stop offset="1" stopColor={col.light} />
          </linearGradient>
          <radialGradient id="wpv-shine" cx="0.4" cy="0.2" r="0.7">
            <stop offset="0" stopColor="#ffffff" stopOpacity="0.22" />
            <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
          </radialGradient>
        </defs>

        <rect x="0" y="0" width="300" height="470" fill="url(#wpv-bg)" />

        {/* bust / shoulders */}
        <path d="M60 470 C 60 400, 96 372, 150 372 C 204 372, 240 400, 240 470 Z" fill={skin} opacity="0.9" />
        {/* neck */}
        <rect x="132" y="150" width="36" height="80" rx="16" fill={skin} />
        {/* hair length (behind head) */}
        <g strokeLinecap="round" fill="none" strokeWidth={152 / N + 2.4}>
          {strands.map((st) => (
            <path key={st.key} d={strandPath(st.x, st.topY, st.b, amp, wl, st.phase)} stroke={st.grad ? "url(#wpv-bal)" : st.stroke} />
          ))}
        </g>
        {/* head / face */}
        <ellipse cx="150" cy="116" rx="52" ry="60" fill={skin} />
        <ellipse cx="150" cy="116" rx="52" ry="60" fill="url(#wpv-shine)" />
        {/* crown cap (hair over the head) */}
        <path
          d="M97 118 C 96 66, 118 40, 150 40 C 182 40, 204 66, 203 118 C 190 92, 172 80, 150 80 C 128 80, 110 92, 97 118 Z"
          fill={col.swatch}
        />
        <path
          d="M97 118 C 96 66, 118 40, 150 40 C 182 40, 204 66, 203 118 C 190 92, 172 80, 150 80 C 128 80, 110 92, 97 118 Z"
          fill="url(#wpv-shine)"
        />
        {/* money-piece front framing */}
        {s.highlights === "Money piece" ? (
          <>
            <path d={strandPath(112, 96, bottomY * 0.86, amp, wl, 0.3)} stroke={col.light} strokeWidth="5" fill="none" strokeLinecap="round" />
            <path d={strandPath(188, 96, bottomY * 0.86, amp, wl, 0.9)} stroke={col.light} strokeWidth="5" fill="none" strokeLinecap="round" />
          </>
        ) : null}
      </svg>
      )}

      {render?.pending ? <div className="wpv-shimmer" aria-hidden="true" /> : null}
      {hasImage ? <span className="wpv-badge">AI preview</span> : render?.pending ? <span className="wpv-badge">Rendering…</span> : null}

      {/* length ticks */}
      <div className="wpv-ticks" aria-hidden="true">
        {[
          { label: "chin", at: 8 },
          { label: "shoulder", at: 14 },
          { label: "chest", at: 20 },
          { label: "waist", at: 28 },
        ].map((m) => (
          <span key={m.label} style={{ top: `${((m.at - 8) / 22) * 100}%` }} className={s.lengthInches >= m.at ? "on" : ""}>
            {m.label}
          </span>
        ))}
      </div>
    </div>
  );
}
