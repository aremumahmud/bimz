"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowUpRight01Icon, Tick02Icon, SparklesIcon } from "@hugeicons/core-free-icons";
import {
  baseOptions,
  capSizeOptions,
  colours,
  defaultSelections,
  densityOptions,
  estimate,
  formatMoney,
  guideLine,
  highlightOptions,
  makeShareCode,
  readBuild,
  readBuildCode,
  selectionRows,
  skinTones,
  STEP_COUNT,
  storeBuild,
  storeBuildCode,
  stepTitles,
  summaryLine,
  textures,
  type Selections,
} from "@/lib/wigBuilder";
import { useAuth } from "@/context/AuthContext";
import { createClient } from "@/lib/supabase/client";
import AuthGate from "@/components/AuthGate";
import WigPreview from "@/components/builder/WigPreview";
import { useWigRender } from "@/components/builder/useWigRender";

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active} className={`bld-chip${active ? " on" : ""}`}>
      {children}
    </button>
  );
}

function Step({ n, title, hint, children }: { n: number; title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="bld-step">
      <p className="bld-step-n">Step {n} of {STEP_COUNT}</p>
      <h2>{title}</h2>
      {hint ? <p className="bld-step-hint">{hint}</p> : null}
      <div className="bld-step-body">{children}</div>
    </section>
  );
}

const COMFORT = [
  ["siliconeStrips", "Silicone strips", "Extra hold without adhesive"],
  ["gluelessBand", "Glueless band", "Adjustable — wear it straight away"],
  ["medicalCap", "Medical-grade cap", "Comfort lining for sensitive scalps (+$90)"],
] as const;

export default function WigBuilder() {
  const router = useRouter();
  const { user } = useAuth();
  const [supabase] = useState(() => createClient());
  const [s, setS] = useState<Selections>(defaultSelections);
  const [gate, setGate] = useState(false);
  const [savedCode, setSavedCode] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  // Resume a saved build. A ?code=/?build= in the URL loads it from the account
  // (cross-device); otherwise fall back to the local draft.
  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get("code") || new URLSearchParams(window.location.search).get("build");
    if (code) {
      (async () => {
        try {
          const res = await fetch(`/api/builds/resume?code=${encodeURIComponent(code)}`);
          const d = await res.json();
          if (res.ok && d.selections) {
            setS({ ...defaultSelections, ...d.selections });
            storeBuildCode(code);
            setHydrated(true);
            return;
          }
        } catch { /* fall through to local */ }
        const prev = readBuild();
        if (prev) setS(prev);
        setHydrated(true);
      })();
      return;
    }
    const prev = readBuild();
    if (prev) setS(prev);
    setHydrated(true);
  }, []);
  useEffect(() => {
    if (hydrated) storeBuild(s);
  }, [s, hydrated]);

  const update = (patch: Partial<Selections>, step: number) =>
    setS((prev) => ({ ...prev, ...patch, touched: [...prev.touched.filter((t) => t !== step), step] }));

  const render = useWigRender(s);
  const price = estimate(s);
  const rows = selectionRows(s);
  const progress = (s.touched.length / STEP_COUNT) * 100;

  const sendToBimz = () => {
    storeBuild(s);
    const code = savedCode ?? readBuildCode();
    router.push(`/booking?custom=1${s.journeyType === "medical" ? "&medical=1" : ""}${code ? `&build=${code}` : ""}`);
  };
  const saveBuild = async () => {
    if (!user) {
      setGate(true);
      return;
    }
    setSaveError(null);
    const code = makeShareCode();
    // Persist the build to the account (RLS-scoped).
    const { error } = await supabase.from("custom_builds").insert({
      user_id: user.id,
      share_code: code,
      selections: s,
      estimate: { low: price.low, high: price.high, mid: price.mid, summary: summaryLine(s) },
    });
    if (error) {
      setSaveError(error.message);
      return;
    }
    storeBuildCode(code);
    setSavedCode(code);
  };

  return (
    <section className="view">
      <div className="wrap bld">
        <div className="bld-head">
          <div className="eyebrow">Bimz live builder</div>
          <h1>Build your wig, one choice at a time.</h1>
          <p>
            We start from our house base — natural 1B, silky straight, 14&quot; — and you add to it.
            No pressure; nothing is confirmed until we speak. Watch it come together on the right as
            you choose.
          </p>
        </div>

        <div className="bld-layout">
          {/* Steps */}
          <div className="bld-steps">
            <Step n={1} title="Fashion or medical?" hint="This tailors the fit, cap and comfort options — and how we care for you.">
              <div className="bld-chips bld-chips-journey">
                <Chip active={s.journeyType === "fashion"} onClick={() => update({ journeyType: "fashion" }, 8)}>Fashion &amp; everyday</Chip>
                <Chip active={s.journeyType === "medical"} onClick={() => update({ journeyType: "medical" }, 8)}>Medical &amp; hair-loss</Chip>
              </div>
            </Step>

            <Step n={2} title={stepTitles[0]} hint="We preview every piece on this tone, so what you see is closer to you.">
              <div className="bld-chips">
                {skinTones.map((t) => (
                  <Chip key={t.name} active={s.touched.includes(0) && s.skinTone === t.name} onClick={() => update({ skinTone: t.name }, 0)}>
                    <span className="bld-sw" style={{ background: t.swatch }} />
                    {t.name}
                  </Chip>
                ))}
              </div>
            </Step>

            <Step n={3} title={stepTitles[1]} hint="Selecting a texture reshapes the piece on the stand.">
              <div className="bld-chips">
                {textures.map((t) => (
                  <Chip key={t} active={s.texture === t} onClick={() => update({ texture: t }, 1)}>{t}</Chip>
                ))}
              </div>
            </Step>

            <Step n={4} title={stepTitles[2]} hint="Measured from the crown, straightened.">
              <div className="bld-length">
                <span className="bld-length-val">{s.lengthInches}&quot;</span>
                <span className="bld-length-cap">8 bob · 14 mid · 22 long · 30 extra long</span>
              </div>
              <input
                className="bld-slider"
                type="range"
                min={8}
                max={30}
                step={2}
                value={s.lengthInches}
                onChange={(e) => update({ lengthInches: Number(e.target.value) }, 2)}
              />
              <div className="bld-slider-marks"><span>8&quot;</span><span>14&quot;</span><span>22&quot;</span><span>30&quot;</span></div>
            </Step>

            <Step n={5} title={stepTitles[3]} hint="Shades are a guide; your consultant confirms the final colour.">
              <div className="bld-chips">
                {colours.map((c) => (
                  <Chip key={c.name} active={s.colour === c.name} onClick={() => update({ colour: c.name }, 3)}>
                    <span className="bld-sw" style={{ background: c.swatch }} />
                    {c.name}
                  </Chip>
                ))}
              </div>
            </Step>

            <Step n={6} title={stepTitles[4]} hint="Optional. Lights add depth and dimension.">
              <div className="bld-chips">
                {highlightOptions.map((h) => (
                  <Chip key={h} active={s.highlights === h} onClick={() => update({ highlights: h }, 4)}>{h}</Chip>
                ))}
              </div>
            </Step>

            <Step n={7} title={stepTitles[5]} hint="This changes how the hairline sits and how it feels to wear.">
              <div className="bld-chips">
                {baseOptions.map((b) => (
                  <Chip key={b} active={s.base === b} onClick={() => update({ base: b }, 5)}>{b}</Chip>
                ))}
              </div>
              <div className="bld-switches">
                {COMFORT.map(([key, label, note]) => {
                  const on = s[key];
                  return (
                    <button key={key} type="button" className={`bld-switch${on ? " on" : ""}`} onClick={() => update({ [key]: !on } as Partial<Selections>, 5)} aria-pressed={on}>
                      <span className="bld-switch-tx"><b>{label}</b><span>{note}</span></span>
                      <span className="bld-switch-track" aria-hidden="true"><span className="bld-switch-knob">{on ? <HugeiconsIcon icon={Tick02Icon} size={12} strokeWidth={2.4} /> : null}</span></span>
                    </button>
                  );
                })}
              </div>
            </Step>

            <Step n={8} title={stepTitles[6]} hint="Fullness, not length.">
              <div className="bld-chips">
                {densityOptions.map((d) => (
                  <Chip key={d} active={s.density === d} onClick={() => update({ density: d }, 6)}>{d}</Chip>
                ))}
              </div>
            </Step>

            <Step n={9} title={stepTitles[7]} hint="Not sure? Choose custom and we'll measure at your fitting.">
              <div className="bld-chips">
                {capSizeOptions.map((c) => (
                  <Chip key={c} active={s.capSize === c} onClick={() => update({ capSize: c }, 7)}>{c}</Chip>
                ))}
              </div>
            </Step>
          </div>

          {/* Sticky preview + summary */}
          <aside className="bld-side">
            <div className="bld-preview-card">
              <WigPreview s={s} render={render} />
              <div className="bld-preview-tag">
                <span className="script">Preview</span>
                <span>{s.touched.length === 0 ? "House base unit" : summaryLine(s)}</span>
              </div>
            </div>

            <div className="bld-summary">
              <div className="bld-summary-top">
                <h3>Your piece so far</h3>
                <span>{s.touched.length} of {STEP_COUNT}</span>
              </div>
              <div className="bld-progress"><span style={{ width: `${progress}%` }} /></div>
              <dl className="bld-rows">
                {rows.map((r) => (
                  <div key={r.label}><dt>{r.label}</dt><dd className={r.chosen ? "" : "todo"}>{r.value}</dd></div>
                ))}
              </dl>
            </div>

            <div className="bld-guide">
              <span className="bld-guide-ic" aria-hidden="true"><HugeiconsIcon icon={SparklesIcon} size={18} strokeWidth={1.7} /></span>
              <p>{guideLine(s)}</p>
            </div>

            <div className="bld-price">
              <p className="bld-price-val">{formatMoney(price.low)} – {formatMoney(price.high)}</p>
              <p className="bld-price-note">estimate · confirmed at your consultation</p>
              {savedCode ? (
                <div className="bld-saved">
                  <HugeiconsIcon icon={Tick02Icon} size={16} strokeWidth={2.2} />
                  Saved to My Bimz — code <b>{savedCode}</b>
                </div>
              ) : null}
              {saveError ? <div className="bld-saveerr">Couldn&apos;t save — {saveError}. Please try again.</div> : null}
              <div className="bld-cta">
                <button type="button" className="bld-send" onClick={sendToBimz}>
                  Send to Bimz Hair
                  <HugeiconsIcon icon={ArrowUpRight01Icon} size={16} strokeWidth={2} />
                </button>
                <button type="button" className="bld-save" onClick={saveBuild}>
                  {savedCode ? "Saved" : "Save my build"}
                </button>
              </div>
            </div>
          </aside>
        </div>
      </div>

      {/* mobile sticky bar */}
      <div className="bld-mobilebar">
        <div>
          <b>{formatMoney(price.low)} – {formatMoney(price.high)}</b>
          <span>{s.touched.length}/{STEP_COUNT} chosen</span>
        </div>
        <button type="button" onClick={sendToBimz}>Send to Bimz</button>
      </div>

      <AuthGate
        open={gate}
        onClose={() => setGate(false)}
        title="Create an account to save your build"
        body="Sign in or create a free account to keep this custom piece in My Bimz — and pick up right where you left off."
      />
    </section>
  );
}
