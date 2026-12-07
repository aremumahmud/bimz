"use client";

import { useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { CheckmarkCircle02Icon, ArrowRight02Icon } from "@hugeicons/core-free-icons";

/* "Join the Bimz Insider." — canvas design (dark band, paper form card) wired
   to the real newsletter endpoint, same as the shared chrome Insider. */

const PERKS = [
  "First look at new pieces & collections",
  "Fit, colour & care guidance you can use",
  "Private offers & event invitations",
  "No noise — unsubscribe anytime",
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
    try {
      const res = await fetch("/api/newsletter/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, name, source: "form" }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) setDone(true);
      else setError(data.error || "Something went wrong.");
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="v5-dark">
      <div className="v5wrap v5-section v5-insider">
        <div className="v5-split-copy">
          <span className="v5-eyebrow v5-accent">Bimz Insider</span>
          <h2 className="v5-h2-md" style={{ color: "#fff" }}>
            Join the Bimz Insider.
          </h2>
          <p className="v5-lede v5-on2" style={{ maxWidth: "44ch" }}>
            A short note when it&apos;s worth it — new arrivals, fit and colour guidance, studio events
            and private offers for insiders only.
          </p>
          <ul className="v5-perks">
            {PERKS.map((p) => (
              <li key={p}>
                <HugeiconsIcon icon={CheckmarkCircle02Icon} size={16} strokeWidth={1.7} />
                {p}
              </li>
            ))}
          </ul>
        </div>

        {done ? (
          <div className="v5-insider-form v5-insider-done" role="status">
            <HugeiconsIcon icon={CheckmarkCircle02Icon} size={28} strokeWidth={1.5} />
            <h3>You&apos;re on the list.</h3>
            <p>Thank you for joining the Bimz Insider — keep an eye on your inbox.</p>
          </div>
        ) : (
          <form className="v5-insider-form" onSubmit={submit}>
            <h3>Get on the list</h3>
            <label>
              <span>First name (optional)</span>
              <input type="text" name="name" placeholder="Your first name" autoComplete="given-name" />
            </label>
            <label>
              <span>Email address</span>
              <input type="email" name="email" placeholder="you@email.com" required autoComplete="email" />
            </label>
            <button type="submit" className="v5btn v5btn-ink" disabled={busy}>
              {busy ? "Joining…" : "Join the Bimz Insider"}
              {!busy && <HugeiconsIcon icon={ArrowRight02Icon} size={18} strokeWidth={1.5} />}
            </button>
            {error ? (
              <p className="v5-insider-err" role="alert">{error}</p>
            ) : (
              <p className="v5-insider-fine">
                By joining you agree to receive emails from Bimz Hair. Unsubscribe anytime.
              </p>
            )}
          </form>
        )}
      </div>
    </section>
  );
}
