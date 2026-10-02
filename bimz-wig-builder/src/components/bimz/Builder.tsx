import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";

import { Stage } from "./Stage";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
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
  selectionRows,
  stepTitles,
  storeBuild,
  textures,
  type Selections,
} from "@/lib/build";
import { skinTones } from "@/lib/render";
import { renderKey } from "@/lib/render";
import { specOf, useLiveRender, usePrewarm } from "@/lib/useRender";

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`flex items-center gap-2 rounded-[3px] border px-3.5 py-2 text-sm transition-colors ${
        active
          ? "border-primary bg-lavender text-deep-purple"
          : "border-hairline bg-card text-foreground hover:bg-lavender/50"
      }`}
    >
      {children}
    </button>
  );
}

function Section({
  step,
  title,
  hint,
  children,
}: {
  step: number;
  title: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="card-bimz p-6">
      <div className="mb-4">
        <p className="text-[11px] tracking-[0.2em] text-muted-foreground">STEP {step} OF 8</p>
        <h2 className="mt-1 text-2xl">{title}</h2>
        {hint ? <p className="mt-1 text-sm text-muted-foreground">{hint}</p> : null}
      </div>
      {children}
    </section>
  );
}

export function Builder({ initial }: { initial?: Selections }) {
  const navigate = useNavigate();
  const [s, setS] = useState<Selections>(initial ?? defaultSelections);
  const [email, setEmail] = useState("");
  const [savedCode, setSavedCode] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const update = (patch: Partial<Selections>, step: number) =>
    setS((prev) => ({
      ...prev,
      ...patch,
      touched: prev.touched.includes(step) ? prev.touched.filter((t) => t !== step).concat(step) : [...prev.touched, step],
    }));

  usePrewarm();
  const render = useLiveRender(s);
  const price = estimate(s);
  const rows = selectionRows(s);
  const progress = (s.touched.length / 8) * 100;

  const sendToBimz = () => {
    storeBuild(s);
    navigate({ to: "/review" });
  };

  const saveBuild = async () => {
    if (!email.trim() || !email.includes("@")) {
      toast.error("Please add an email so we can send your build back to you.");
      return;
    }
    setSaving(true);
    const code = makeShareCode();
    const { error } = await supabase.from("builds").insert({
      share_code: code,
      email: email.trim(),
      selections: JSON.parse(JSON.stringify(s)),
      estimate_low: price.low,
      estimate_high: price.high,
      image_id: renderKey(specOf(s)),
    });
    setSaving(false);
    if (error) {
      toast.error("We couldn't save that just now. Please try again.");
      return;
    }
    setSavedCode(code);
  };

  return (
    <div className="mx-auto max-w-6xl px-5 pb-32 lg:pb-16">
      <div className="py-10">
        <p className="text-[11px] tracking-[0.24em] text-muted-foreground">BIMZ LIVE BUILDER</p>
        <h1 className="mt-2 max-w-xl text-4xl leading-tight">Build your wig, one choice at a time</h1>
        <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground">
          We start from our house base unit — natural 1B, silky straight, 14 inches — and you add to
          it. No pressure, nothing is confirmed until we speak.
        </p>
      </div>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)] lg:items-start">
        <div className="lg:sticky lg:top-24">
          <Stage s={s} render={render} />
        </div>

        <div className="space-y-5">
          <div className="card-bimz p-6">
            <div className="flex items-baseline justify-between">
              <h2 className="text-xl">Your piece so far</h2>
              <span className="text-xs text-muted-foreground">{s.touched.length} of 8 chosen</span>
            </div>
            <div className="mt-3 h-1 w-full rounded-full bg-lavender">
              <div
                className="h-1 rounded-full bg-primary transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
            <dl className="mt-4 space-y-2 text-sm">
              {rows.map((r) => (
                <div key={r.label} className="flex justify-between gap-4 border-b border-hairline pb-2 last:border-0">
                  <dt className="text-muted-foreground">{r.label}</dt>
                  <dd className={r.value === "choose" ? "text-rose" : "text-foreground"}>{r.value}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="rounded-[6px] border border-hairline bg-blush p-5">
            <p className="text-[11px] tracking-[0.2em] text-deep-purple">YOUR GUIDE</p>
            <p className="mt-2 text-sm leading-relaxed text-foreground">
              {guideLine(s)}
            </p>
          </div>

          <Section
            step={1}
            title={stepTitles[0]!}
            hint="We preview every piece on this tone, so what you see is closer to you."
          >
            <div className="flex flex-wrap gap-2">
              {skinTones.map((t) => (
                <Chip
                  key={t.name}
                  active={s.touched.includes(0) && s.skinTone === t.name}
                  onClick={() => update({ skinTone: t.name }, 0)}
                >
                  <span
                    className="h-3.5 w-3.5 rounded-full border border-hairline"
                    style={{ backgroundColor: t.swatch }}
                  />
                  {t.name}
                </Chip>
              ))}
            </div>
            <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
              Choose the tone closest to yours so you can judge the colour against skin.
            </p>
          </Section>


          <Section step={2} title={stepTitles[1]!} hint="Selecting a texture swaps the piece on the stand.">
            <div className="flex flex-wrap gap-2">
              {textures.map((t) => (
                <Chip key={t} active={s.texture === t} onClick={() => update({ texture: t }, 1)}>
                  {t}
                </Chip>
              ))}
            </div>
          </Section>

          <Section step={3} title={stepTitles[2]!} hint="Measured from the crown, straightened.">
            <div className="flex items-baseline gap-3">
              <span className="font-display text-3xl">{s.lengthInches}"</span>
              <span className="text-xs text-muted-foreground">8 bob · 14 mid · 22 long · 30 extra long</span>
            </div>
            <Slider
              className="mt-5"
              min={8}
              max={30}
              step={2}
              value={[s.lengthInches]}
              onValueChange={(v) => update({ lengthInches: v[0]! }, 2)}
            />
            <div className="mt-2 flex justify-between text-[11px] text-muted-foreground">
              <span>8"</span>
              <span>14"</span>
              <span>22"</span>
              <span>30"</span>
            </div>
          </Section>

          <Section step={4} title={stepTitles[3]!} hint="Shades are a guide; your consultant confirms the final colour.">
            <div className="flex flex-wrap gap-2">
              {colours.map((c) => (
                <Chip key={c.name} active={s.colour === c.name} onClick={() => update({ colour: c.name }, 3)}>
                  <span
                    className="h-3.5 w-3.5 rounded-full border border-hairline"
                    style={{ backgroundColor: c.swatch }}
                  />
                  {c.name}
                </Chip>
              ))}
            </div>
          </Section>

          <Section step={5} title={stepTitles[4]!} hint="Optional. Lights add depth and dimension.">
            <div className="flex flex-wrap gap-2">
              {highlightOptions.map((h) => (
                <Chip key={h} active={s.highlights === h} onClick={() => update({ highlights: h }, 4)}>
                  {h}
                </Chip>
              ))}
            </div>
          </Section>

          <Section step={6} title={stepTitles[5]!} hint="This changes how the hairline sits and how it feels to wear.">
            <div className="flex flex-wrap gap-2">
              {baseOptions.map((b) => (
                <Chip key={b} active={s.base === b} onClick={() => update({ base: b }, 5)}>
                  {b}
                </Chip>
              ))}
            </div>
            <div className="mt-5 space-y-3">
              {(
                [
                  ["siliconeStrips", "Silicone strips", "Extra hold without adhesive"],
                  ["gluelessBand", "Glueless band", "Adjustable, wear it straight away"],
                  ["medicalCap", "Medical-grade cap", "Comfort lining for sensitive scalps"],
                ] as const
              ).map(([key, label, note]) => (
                <label key={key} className="flex items-center justify-between gap-4">
                  <span className="text-sm">
                    {label}
                    <span className="block text-xs text-muted-foreground">{note}</span>
                  </span>
                  <Switch
                    checked={s[key]}
                    onCheckedChange={(v) => update({ [key]: v } as Partial<Selections>, 5)}
                  />
                </label>
              ))}
            </div>
          </Section>

          <Section step={7} title={stepTitles[6]!} hint="Fullness, not length.">
            <div className="flex flex-wrap gap-2">
              {densityOptions.map((d) => (
                <Chip key={d} active={s.density === d} onClick={() => update({ density: d }, 6)}>
                  {d}
                </Chip>
              ))}
            </div>
          </Section>

          <Section step={8} title={stepTitles[7]!} hint="Not sure? Choose custom and we'll measure at your fitting.">
            <div className="flex flex-wrap gap-2">
              {capSizeOptions.map((c) => (
                <Chip key={c} active={s.capSize === c} onClick={() => update({ capSize: c }, 7)}>
                  {c}
                </Chip>
              ))}
            </div>
          </Section>

          <div className="card-bimz p-6">
            <p className="font-display text-2xl">
              {formatMoney(price.low)} – {formatMoney(price.high)}
            </p>
            <p className="mt-1 text-xs tracking-wide text-muted-foreground">
              estimate · confirmed at consultation
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Button className="rounded-[3px]" onClick={sendToBimz}>
                Send to Bimz Hair
              </Button>
              <Dialog>
                <DialogTrigger asChild>
                  <Button variant="outline" className="rounded-[3px]">
                    Save my build
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle className="font-display">Save this build</DialogTitle>
                    <DialogDescription>
                      We'll give you a short code so you can open it again later.
                    </DialogDescription>
                  </DialogHeader>
                  {savedCode ? (
                    <div className="space-y-2">
                      <p className="text-sm">Saved — open it later with this code</p>
                      <p className="font-display text-2xl text-deep-purple">{savedCode}</p>
                      <p className="text-xs text-muted-foreground">
                        Or visit bimzhair.com/build/{savedCode}
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <Input
                        type="email"
                        placeholder="you@email.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                      />
                      <Button className="rounded-[3px]" onClick={saveBuild} disabled={saving}>
                        {saving ? "Saving…" : "Save my build"}
                      </Button>
                    </div>
                  )}
                </DialogContent>
              </Dialog>
            </div>
          </div>
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-hairline bg-card/95 px-5 py-3 backdrop-blur lg:hidden">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm">
              {formatMoney(price.low)} – {formatMoney(price.high)}
            </p>
            <p className="text-[10px] text-muted-foreground">estimate · confirmed at consultation</p>
          </div>
          <Button className="rounded-[3px]" onClick={sendToBimz}>
            Send to Bimz Hair
          </Button>
        </div>
      </div>
    </div>
  );
}
