import type { Selections } from "@/lib/build";
import type { RenderState } from "@/lib/useRender";

function LengthGuide({ inches }: { inches: number }) {
  const pct = ((inches - 8) / 22) * 100;
  const marks = [
    { at: 8, label: "chin" },
    { at: 14, label: "shoulder" },
    { at: 20, label: "chest" },
    { at: 28, label: "waist" },
  ];
  return (
    <div className="absolute top-8 bottom-8 right-4 w-px bg-hairline">
      {marks.map((m) => (
        <span
          key={m.label}
          className="absolute -translate-y-1/2 whitespace-nowrap text-[10px] text-muted-foreground"
          style={{ top: `${((m.at - 8) / 22) * 100}%`, right: 8 }}
        >
          {m.label}
        </span>
      ))}
      <span
        className="absolute -right-[3px] h-[7px] w-[7px] -translate-y-1/2 rounded-full bg-primary transition-all duration-300"
        style={{ top: `${pct}%` }}
      />
    </div>
  );
}

function CapDiagram({ s }: { s: Selections }) {
  const items = [
    { on: s.siliconeStrips, label: "Silicone strips" },
    { on: s.gluelessBand, label: "Glueless band" },
    { on: s.medicalCap, label: "Comfort lining" },
  ];
  return (
    <div className="card-bimz mt-3 flex items-center gap-4 p-3">
      <svg viewBox="0 0 80 60" className="h-14 w-20 shrink-0" aria-hidden="true">
        <ellipse cx="40" cy="34" rx="30" ry="22" fill="var(--lavender)" stroke="var(--hairline)" />
        <path d="M12 30c8-14 20-20 28-20s20 6 28 20" fill="none" stroke="var(--rose)" strokeWidth="1.5" />
        {s.gluelessBand && (
          <ellipse cx="40" cy="48" rx="28" ry="5" fill="none" stroke="var(--primary)" strokeWidth="1.5" />
        )}
        {s.siliconeStrips && (
          <>
            <line x1="18" y1="42" x2="28" y2="44" stroke="var(--deep-purple)" strokeWidth="2" />
            <line x1="52" y1="44" x2="62" y2="42" stroke="var(--deep-purple)" strokeWidth="2" />
          </>
        )}
        {s.medicalCap && <ellipse cx="40" cy="34" rx="22" ry="15" fill="var(--blush)" opacity="0.9" />}
      </svg>
      <div className="text-xs text-muted-foreground">
        <p className="text-foreground">{s.base ?? "Base not chosen yet"}</p>
        <p className="mt-1">
          {items.filter((i) => i.on).length === 0
            ? "No comfort extras selected"
            : items
                .filter((i) => i.on)
                .map((i) => i.label)
                .join(" · ")}
        </p>
      </div>
    </div>
  );
}

export function Stage({ s, render }: { s: Selections; render: RenderState }) {
  const tag = render.isBase
    ? "Base image · Bimz studio"
    : render.approved
      ? "Approved by Bimz"
      : "AI render · pending Bimz's approval";

  return (
    <div>
      <div className="card-bimz relative aspect-[4/5] w-full overflow-hidden bg-lavender/40">
        <img
          key={render.url}
          src={render.url}
          alt={`${s.texture}, ${s.lengthInches} inches, ${s.colour} on a ${s.skinTone.toLowerCase()} skin tone`}
          className="animate-in fade-in h-full w-full object-cover duration-400"
        />

        {render.pending ? (
          <div className="absolute inset-0 flex items-end justify-center bg-card/30 backdrop-blur-[1px]">
            <div className="pointer-events-none absolute inset-0 animate-pulse bg-gradient-to-br from-lavender/60 via-transparent to-blush/60" />
            <span className="relative mb-6 rounded-[3px] bg-card/95 px-3 py-1.5 text-[11px] tracking-wide text-deep-purple">
              Rendering your piece…
            </span>
          </div>
        ) : null}

        <LengthGuide inches={s.lengthInches} />
        {render.pending ? null : (
        <span
          className={`absolute left-3 top-3 rounded-[3px] bg-card/90 px-2 py-1 text-[10px] tracking-wide ${
            render.approved && !render.isBase ? "text-status-approved" : "text-muted-foreground"
          }`}
        >
          {tag}
        </span>
        )}
      </div>

      <div className="mt-3 space-y-1 text-xs text-muted-foreground">
        <p>
          {s.skinTone} · {s.texture} · {s.lengthInches}" · {s.colour}
        </p>
        {render.failed ? (
          <p className="text-status-pending">
            Couldn't render this one — showing the closest we have.
          </p>
        ) : null}
      </div>

      <CapDiagram s={s} />
    </div>
  );
}
