"use client";

import { useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  SparklesIcon,
  PaletteIcon,
  GiftIcon,
  CheckmarkBadge01Icon,
  MailOpen01Icon,
  ArrowUpRight01Icon,
  CheckmarkCircle02Icon,
} from "@hugeicons/core-free-icons";

const PERKS = [
  { icon: SparklesIcon, label: "First look at new pieces & collections" },
  { icon: PaletteIcon, label: "Fit, colour & care guidance you can use" },
  { icon: GiftIcon, label: "Private offers & event invitations" },
  { icon: CheckmarkBadge01Icon, label: "No noise — unsubscribe anytime" },
];

export default function Insider() {
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const email = (form.elements.namedItem("email") as HTMLInputElement)?.value?.trim();
    const name = (form.elements.namedItem("name") as HTMLInputElement)?.value?.trim();
    if (!email) return;
    setBusy(true);
    setError(null);
    const res = await fetch("/api/newsletter/subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, name, source: "form" }),
    });
    const data = await res.json();
    setBusy(false);
    if (res.ok) setDone(true);
    else setError(data.error || "Something went wrong.");
  };

  return (
    <section className="insider2-wrap">
      <div className="wrap">
        <div className="insider2">
          <div className="ins-copy">
            <div className="eyebrow">Bimz insider</div>
            <h2>Join the Bimz Insider.</h2>
            <p>
              A short note from Bimz when something is worth knowing — new arrivals, fit and colour
              guidance, studio events and private offers for insiders only.
            </p>
            <ul className="ins-perks">
              {PERKS.map((perk) => (
                <li key={perk.label}>
                  <span className="ins-ic" aria-hidden="true">
                    <HugeiconsIcon icon={perk.icon} size={17} strokeWidth={1.7} />
                  </span>
                  {perk.label}
                </li>
              ))}
            </ul>
            <span className="script">You&apos;re always welcome here ♡</span>
          </div>

          {done ? (
            <div className="ins-form ins-done">
              <span className="ins-form-ic" aria-hidden="true">
                <HugeiconsIcon icon={CheckmarkCircle02Icon} size={26} strokeWidth={1.6} />
              </span>
              <h3>You&apos;re on the list.</h3>
              <p>Thank you for joining the Bimz Insider — keep an eye on your inbox.</p>
            </div>
          ) : (
            <form className="ins-form" onSubmit={submit}>
              <span className="ins-form-ic" aria-hidden="true">
                <HugeiconsIcon icon={MailOpen01Icon} size={24} strokeWidth={1.6} />
              </span>
              <h3>Get on the list</h3>
              <label className="ins-field">
                <span>First name (optional)</span>
                <input type="text" name="name" placeholder="Your first name" />
              </label>
              <label className="ins-field">
                <span>Email address</span>
                <input type="email" name="email" placeholder="you@email.com" required />
              </label>
              <button className="ins-btn" type="submit" disabled={busy}>
                {busy ? "Joining…" : "Join the Bimz Insider"}
                <HugeiconsIcon icon={ArrowUpRight01Icon} size={16} strokeWidth={2} />
              </button>
              {error ? <small style={{ color: "var(--rose)" }}>{error}</small> : <small>By joining you agree to receive emails from Bimz Hair. Unsubscribe anytime.</small>}
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
