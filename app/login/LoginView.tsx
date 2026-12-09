"use client";

import { useState } from "react";
import Link from "next/link";
import { safeNextPath } from "@/lib/safeRedirect";
import { useRouter, useSearchParams } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Mail01Icon,
  LockPasswordIcon,
  UserCircleIcon,
  ViewIcon,
  ViewOffSlashIcon,
  ArrowRight02Icon,
  ArrowLeft01Icon,
  SparklesIcon,
  FavouriteIcon,
  Calendar03Icon,
} from "@hugeicons/core-free-icons";
import { useAuth } from "@/context/AuthContext";
import { useClient } from "@/context/ClientContext";
import { createClient } from "@/lib/supabase/client";

/* Sign in / Create account — v5 canvas design (split screen: plum brand panel
   + paper form panel). Sign-in, sign-up, newsletter opt-in and email
   confirmation behave as before. Adds a working password reset:
   "Forgot?" → reset email → /auth/callback (existing) → ?mode=update to set a
   new password. Supabase must allow-list <site>/auth/callback as a redirect URL. */

const PERKS = [
  { icon: Calendar03Icon, label: "Your consultations & appointments in one place" },
  { icon: FavouriteIcon, label: "Save the pieces you love" },
  { icon: SparklesIcon, label: "Pick up your custom builds where you left off" },
];

type Mode = "signin" | "signup" | "reset" | "update";

/** Only same-site paths may be used as a post-login redirect (no open redirects). */
function safeNext(raw: string | null): string {
  return safeNextPath(raw, typeof window !== "undefined" ? window.location.origin : "https://bimzhair.com");
}

export default function LoginView() {
  const router = useRouter();
  const params = useSearchParams();
  const { signIn, signUp } = useAuth();
  const { patch } = useClient();
  const next = safeNext(params.get("next"));
  const initial = params.get("mode");
  const [mode, setMode] = useState<Mode>(
    initial === "signup" ? "signup" : initial === "update" ? "update" : initial === "reset" ? "reset" : "signin",
  );
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [newsletter, setNewsletter] = useState(true);
  const [agree, setAgree] = useState(false);

  const switchMode = (m: Mode) => {
    setMode(m);
    setError(null);
    setNotice(null);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      if (mode === "reset") {
        const supabase = createClient();
        const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent("/login?mode=update")}`;
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo });
        if (error) return setError(error.message);
        // Same message whether or not the address has an account (no account enumeration).
        setNotice("If there's an account for that email, a reset link is on its way. Check your inbox (and spam).");
        return;
      }
      if (mode === "update") {
        const supabase = createClient();
        const { data } = await supabase.auth.getSession();
        if (!data.session) return setError("This reset link has expired. Please request a new one.");
        const { error } = await supabase.auth.updateUser({ password: pw });
        if (error) return setError(error.message);
        setNotice("Your password has been updated.");
        router.push(next);
        return;
      }
      if (mode === "signup") {
        if (!agree) return setError("Please agree to the policies to create your account.");
        const { error, needsConfirmation } = await signUp(email, pw, name.trim() || undefined);
        if (error) return setError(error);
        patch({ joinInsider: newsletter });
        if (newsletter) {
          void fetch("/api/newsletter/subscribe", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email: email.trim(), name: name.trim() || undefined, source: "signup" }),
          });
        }
        if (needsConfirmation) {
          setNotice("Check your email to confirm your account, then sign in.");
          setMode("signin");
          return;
        }
      } else {
        const { error } = await signIn(email, pw);
        if (error) return setError(error);
      }
      router.push(next);
    } finally {
      setBusy(false);
    }
  };

  const COPY: Record<Mode, { eyebrow: string; title: string; sub: string; cta: string }> = {
    signin: { eyebrow: "My Bimz · Sign in", title: "Welcome back.", sub: "Sign in to see your consultations, builds and saved pieces.", cta: "Sign in" },
    signup: { eyebrow: "My Bimz · Create account", title: "Join Bimz Hair.", sub: "Create your account to save pieces, track builds and manage appointments.", cta: "Create account" },
    reset: { eyebrow: "My Bimz · Reset password", title: "Forgotten it?", sub: "Enter your email and we'll send you a link to set a new password.", cta: "Send reset link" },
    update: { eyebrow: "My Bimz · New password", title: "Set a new password.", sub: "Choose a new password for your account (at least 6 characters).", cta: "Update password" },
  };
  const c = COPY[mode];
  const tabbed = mode === "signin" || mode === "signup";

  return (
    <section className="view v5page v5-auth">
      {/* ---------- brand panel ---------- */}
      <aside className="v5-auth-brand">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="v5-auth-photo" src="/images/auth.jpg" alt="" aria-hidden="true" />
        <div className="v5-auth-scrim" aria-hidden="true" />
        <Link href="/" className="v5-auth-logo" aria-label="Bimz Hair — home">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/bimz-logo.avif" alt="Bimz Hair" />
        </Link>
        <div className="v5-auth-brand-copy">
          <span className="v5eyebrow">My Bimz</span>
          <h2>Your hair journey, in one calm place.</h2>
          <ul>
            {PERKS.map((p) => (
              <li key={p.label}>
                <span aria-hidden="true"><HugeiconsIcon icon={p.icon} size={16} strokeWidth={1.7} /></span>
                {p.label}
              </li>
            ))}
          </ul>
        </div>
      </aside>

      {/* ---------- form panel ---------- */}
      <div className="v5-auth-main">
        <div className="v5-auth-top">
          <Link className="v5ul v5-inline-icon v5-auth-back" href="/">
            <HugeiconsIcon icon={ArrowLeft01Icon} size={14} strokeWidth={2} /> Back to the shop
          </Link>
        </div>

        <div className="v5-auth-card">
          {tabbed ? (
            <div className="v5-auth-tabs" role="tablist" aria-label="Account">
              <button type="button" role="tab" aria-selected={mode === "signin"} onClick={() => switchMode("signin")}>Sign in</button>
              <button type="button" role="tab" aria-selected={mode === "signup"} onClick={() => switchMode("signup")}>Create account</button>
            </div>
          ) : null}

          <span className="v5-eyebrow v5-muted">{c.eyebrow}</span>
          <h1 className="v5-auth-title">{c.title}</h1>
          <p className="v5-auth-sub">{c.sub}</p>

          <form className="v5-auth-form" onSubmit={submit}>
            {mode === "signup" ? (
              <label className="v5-auth-field">
                <span>Full name</span>
                <span className="v5-auth-input">
                  <HugeiconsIcon icon={UserCircleIcon} size={18} strokeWidth={1.6} />
                  <input type="text" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" required />
                </span>
              </label>
            ) : null}

            {mode !== "update" ? (
              <label className="v5-auth-field">
                <span>Email</span>
                <span className="v5-auth-input">
                  <HugeiconsIcon icon={Mail01Icon} size={18} strokeWidth={1.6} />
                  <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@email.com" required />
                </span>
              </label>
            ) : null}

            {mode !== "reset" ? (
              <label className="v5-auth-field">
                <span className="v5-auth-field-top">
                  {mode === "update" ? "New password" : "Password"}
                  {mode === "signin" ? (
                    <button type="button" className="v5-auth-forgot" onClick={() => switchMode("reset")}>Forgot?</button>
                  ) : null}
                </span>
                <span className="v5-auth-input">
                  <HugeiconsIcon icon={LockPasswordIcon} size={18} strokeWidth={1.6} />
                  <input
                    type={show ? "text" : "password"}
                    autoComplete={mode === "signin" ? "current-password" : "new-password"}
                    value={pw}
                    onChange={(e) => setPw(e.target.value)}
                    placeholder="••••••••"
                    required
                    minLength={6}
                  />
                  <button type="button" className="v5-auth-eye" onClick={() => setShow((s) => !s)} aria-label={show ? "Hide password" : "Show password"}>
                    <HugeiconsIcon icon={show ? ViewOffSlashIcon : ViewIcon} size={17} strokeWidth={1.6} />
                  </button>
                </span>
              </label>
            ) : null}

            {mode === "signup" ? (
              <div className="v5-auth-checks">
                <label className="v5-bform-consent">
                  <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} required />
                  <span>
                    I agree to the <Link className="v5ul" href="/policies/returns">Appointment, Order &amp; Returns Policy</Link> and{" "}
                    <Link className="v5ul" href="/policies/privacy">Privacy Policy</Link>.
                  </span>
                </label>
                <label className="v5-bform-consent">
                  <input type="checkbox" checked={newsletter} onChange={(e) => setNewsletter(e.target.checked)} />
                  <span>Send me Bimz Hair news, new arrivals and offers. <em className="v5-auth-optout">You can unsubscribe anytime.</em></span>
                </label>
              </div>
            ) : null}

            {error ? <p className="v5-bform-err" role="alert">{error}</p> : null}
            {notice ? <p className="v5-auth-notice" role="status">{notice}</p> : null}

            <button type="submit" className="v5btn v5btn-ink v5-auth-submit" disabled={busy}>
              {busy ? "Please wait…" : c.cta}
              {!busy ? <HugeiconsIcon icon={ArrowRight02Icon} size={18} strokeWidth={1.5} /> : null}
            </button>
          </form>

          <div className="v5-auth-alt">
            {mode === "signin" ? (
              <>New to Bimz? <button type="button" onClick={() => switchMode("signup")}>Create an account</button></>
            ) : mode === "signup" ? (
              <>Already have an account? <button type="button" onClick={() => switchMode("signin")}>Sign in</button></>
            ) : (
              <>Remembered it? <button type="button" onClick={() => switchMode("signin")}>Back to sign in</button></>
            )}
          </div>
          <p className="v5-auth-note">Your account syncs your saved pieces, builds and consultations across devices.</p>
        </div>
      </div>
    </section>
  );
}
