import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { toast } from "sonner";

import { Stage } from "@/components/bimz/Stage";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import {
  estimate,
  formatMoney,
  makeShareCode,
  finalRows,
  shopifyPermalink,
  readBuild,
  type Selections,
} from "@/lib/build";
import { renderKey } from "@/lib/render";
import { specOf, useLiveRender } from "@/lib/useRender";

export const Route = createFileRoute("/review")({
  head: () => ({
    meta: [
      { title: "Review your build — Bimz Live Builder" },
      {
        name: "description",
        content:
          "Check every choice in your custom Bimz Hair wig, see the estimate, add it to your cart or book a consultation with the studio in Frisco.",
      },
      { property: "og:title", content: "Review your build — Bimz Live Builder" },
      {
        property: "og:description",
        content: "Your custom wig, summarised. Add it to your cart or book a consultation.",
      },
    ],
  }),
  component: ReviewPage,
});

function ReviewPage() {
  const [s, setS] = useState<Selections | null>(null);

  useEffect(() => {
    setS(readBuild());
  }, []);

  if (!s) {
    return (
      <div className="mx-auto max-w-2xl px-5 py-24 text-center">
        <h1 className="text-3xl">Nothing to review yet</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          Start your piece in the builder and we'll bring your choices here.
        </p>
        <Link to="/" className="mt-6 inline-block">
          <Button className="rounded-[3px]">Open the builder</Button>
        </Link>
      </div>
    );
  }

  return <ReviewBody s={s} />;
}

function ReviewBody({ s }: { s: Selections }) {
  const render = useLiveRender(s);
  const price = estimate(s);
  const rows = finalRows(s);
  const link = shopifyPermalink(s);

  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    mode: "In person (Frisco)",
    day: "",
  });
  const [sent, setSent] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(link);
      toast.success("Cart link copied");
    } catch {
      toast.error("Copy didn't work — select the text and copy it manually.");
    }
  };

  const bookConsultation = async () => {
    if (!form.name.trim() || !form.email.includes("@")) {
      toast.error("Please add your name and email.");
      return;
    }
    setBusy(true);
    const shareCode = makeShareCode();
    const { data: build, error: buildError } = await supabase
      .from("builds")
      .insert({
        share_code: shareCode,
        email: form.email.trim(),
        selections: JSON.parse(JSON.stringify(s)),
        estimate_low: price.low,
        estimate_high: price.high,
        image_id: renderKey(specOf(s)),
      })
      .select("id")
      .single();

    if (buildError || !build) {
      setBusy(false);
      toast.error("We couldn't send that just now. Please try again.");
      return;
    }

    const { error } = await supabase.from("consultation_requests").insert({
      build_id: build.id,
      name: form.name.trim(),
      email: form.email.trim(),
      phone: form.phone.trim() || null,
      mode: form.mode,
      preferred_day: form.day.trim() || null,
    });
    setBusy(false);
    if (error) {
      toast.error("We couldn't send that just now. Please try again.");
      return;
    }
    setSent(shareCode);
  };

  return (
    <div className="mx-auto max-w-6xl px-5 pb-24">
      <div className="py-10">
        <p className="text-[11px] tracking-[0.24em] text-muted-foreground">YOUR BUILD</p>
        <h1 className="mt-2 text-4xl">Send this to Bimz Hair</h1>
        <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground">
          Here's everything you chose. Add it to your cart, or book a consultation and we'll go
          through it together — whichever feels easier.
        </p>
      </div>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)] lg:items-start">
        <div>
          <Stage s={s} render={render} />
        </div>

        <div className="space-y-5">
          <div className="card-bimz p-6">
            <h2 className="text-xl">Your choices</h2>
            <dl className="mt-4 space-y-2 text-sm">
              {rows.map((r) => (
                <div
                  key={r.label}
                  className="flex justify-between gap-4 border-b border-hairline pb-2 last:border-0"
                >
                  <dt className="text-muted-foreground">{r.label}</dt>
                  <dd>{r.value}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-5 font-display text-2xl">
              {formatMoney(price.low)} – {formatMoney(price.high)}
            </p>
            <p className="text-xs tracking-wide text-muted-foreground">
              estimate · confirmed at consultation
            </p>
          </div>

          <div className="card-bimz p-6">
            <h2 className="text-xl">Add to my Shopify cart</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              connects to a "Custom Wig" product in Shopify
            </p>
            <div className="mt-4 max-h-32 overflow-auto rounded-[3px] border border-hairline bg-lavender/50 p-3 text-[11px] break-all">
              {link}
            </div>
            <div className="mt-4 flex flex-wrap gap-3">
              <Button className="rounded-[3px]" onClick={copyLink}>
                Copy cart link
              </Button>
              <a href={link} target="_blank" rel="noreferrer">
                <Button variant="outline" className="rounded-[3px]">
                  Open on bimzhair.com
                </Button>
              </a>
            </div>
          </div>

          <div className="rounded-[6px] border border-hairline bg-blush p-6">
            <h2 className="text-xl">Book a consultation with this build</h2>
            {sent ? (
              <div className="mt-3 space-y-2">
                <p className="text-sm">
                  Thank you — your build is with us. We'll be in touch to confirm your fitting.
                </p>
                <p className="text-sm text-muted-foreground">Your build code</p>
                <p className="font-display text-2xl text-deep-purple">{sent}</p>
                <p className="text-xs text-muted-foreground">
                  Open it again any time at bimzhair.com/build/{sent}
                </p>
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                <Input
                  placeholder="Your name"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
                <Input
                  type="email"
                  placeholder="Email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
                <Input
                  placeholder="Phone (optional)"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
                <div className="flex flex-wrap gap-2">
                  {["In person (Frisco)", "Virtual"].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setForm({ ...form, mode: m })}
                      className={`rounded-[3px] border px-3.5 py-2 text-sm ${
                        form.mode === m
                          ? "border-primary bg-card text-deep-purple"
                          : "border-hairline bg-card/70"
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
                <Input
                  placeholder="Preferred day (e.g. Saturday morning)"
                  value={form.day}
                  onChange={(e) => setForm({ ...form, day: e.target.value })}
                />
                <Button className="rounded-[3px]" onClick={bookConsultation} disabled={busy}>
                  {busy ? "Sending…" : "Book a consultation"}
                </Button>
              </div>
            )}
          </div>

          <Link to="/" className="inline-block text-sm text-muted-foreground hover:text-foreground">
            Back to the builder
          </Link>
        </div>
      </div>
    </div>
  );
}
