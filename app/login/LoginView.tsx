"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Mail01Icon,
  LockPasswordIcon,
  UserCircleIcon,
  ViewIcon,
  ViewOffSlashIcon,
  ArrowRight01Icon,
  SparklesIcon,
  FavouriteIcon,
  Calendar03Icon,
} from "@hugeicons/core-free-icons";
import { useAuth } from "@/context/AuthContext";
import { useClient } from "@/context/ClientContext";

const PERKS = [
  { icon: Calendar03Icon, label: "Your consultations & appointments in one place" },
  { icon: FavouriteIcon, label: "Save the pieces you love" },
  { icon: SparklesIcon, label: "Pick up your custom builds where you left off" },
];

export default function LoginView() {
  const router = useRouter();
  const params = useSearchParams();
  const { signIn, signUp } = useAuth();
  const { patch } = useClient();
  const next = params.get("next") || "/profile";
  const [mode, setMode] = useState<"signin" | "signup">(params.get("mode") === "signup" ? "signup" : "signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [newsletter, setNewsletter] = useState(true);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      if (mode === "signup") {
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

  return (
    <section className="view">
      <div className="wrap authx">
        <div className="authx-grid">
          {/* Brand column */}
          <aside className="authx-brand">
            <img src="/images/auth.jpg" alt="" />
            <div className="authx-brand-inner">
              <div className="eyebrow">My Bimz</div>
              <h2>Your hair journey, in one calm place.</h2>
              <ul>
                {PERKS.map((p) => (
                  <li key={p.label}>
                    <span aria-hidden="true">
                      <HugeiconsIcon icon={p.icon} size={16} strokeWidth={1.7} />
                    </span>
                    {p.label}
                  </li>
                ))}
              </ul>
              <span className="script">You&apos;re always welcome here ♡</span>
            </div>
          </aside>

          {/* Form column */}
          <div className="authx-form-wrap">
            <div className="crumb">
              <Link href="/">Home</Link> &nbsp;/&nbsp; {mode === "signin" ? "Sign in" : "Create account"}
            </div>

            <div className="authx-tabs" role="tablist">
              <button type="button" role="tab" aria-selected={mode === "signin"} className={mode === "signin" ? "on" : ""} onClick={() => setMode("signin")}>
                Sign in
              </button>
              <button type="button" role="tab" aria-selected={mode === "signup"} className={mode === "signup" ? "on" : ""} onClick={() => setMode("signup")}>
                Create account
              </button>
            </div>

            <h1>{mode === "signin" ? "Welcome back." : "Join Bimz Hair."}</h1>
            <p className="authx-sub">
              {mode === "signin"
                ? "Sign in to see your consultations, builds and saved pieces."
                : "Create your account to save pieces, track builds and manage appointments."}
            </p>

            {/* Google sign-in — hidden until the Google provider is enabled in Supabase.
                Re-enable by uncommenting this block (and it uses signInWithGoogle).
            <button
              type="button"
              className="authx-google"
              disabled={busy}
              onClick={async () => {
                setError(null);
                setBusy(true);
                const { error } = await signInWithGoogle(next);
                if (error) {
                  setError(error);
                  setBusy(false);
                }
                // on success the browser redirects to Google
              }}
            >
              <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
                <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3c-1.6 4.7-6.1 8-11.3 8-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.6 6.1 29.6 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.3-.4-3.5z" />
                <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.6 6.1 29.6 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
                <path fill="#4CAF50" d="M24 44c5.5 0 10.4-2.1 14.1-5.5l-6.5-5.5c-2 1.5-4.7 2.5-7.6 2.5-5.2 0-9.6-3.3-11.2-8l-6.5 5C9.6 39.6 16.2 44 24 44z" />
                <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.1-4.1 5.5l6.5 5.5C40.9 36.3 44 30.7 44 24c0-1.3-.1-2.3-.4-3.5z" />
              </svg>
              Continue with Google
            </button>

            <div className="authx-or"><span>or</span></div>
            */}

            <form className="authx-form" onSubmit={submit}>
              {mode === "signup" ? (
                <label className="authx-field">
                  <span>Full name</span>
                  <span className="authx-input">
                    <HugeiconsIcon icon={UserCircleIcon} size={18} strokeWidth={1.6} />
                    <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" required />
                  </span>
                </label>
              ) : null}

              <label className="authx-field">
                <span>Email</span>
                <span className="authx-input">
                  <HugeiconsIcon icon={Mail01Icon} size={18} strokeWidth={1.6} />
                  <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@email.com" required />
                </span>
              </label>

              <label className="authx-field">
                <span className="authx-field-top">
                  Password
                  {mode === "signin" ? <Link href="/login" className="authx-forgot">Forgot?</Link> : null}
                </span>
                <span className="authx-input">
                  <HugeiconsIcon icon={LockPasswordIcon} size={18} strokeWidth={1.6} />
                  <input type={show ? "text" : "password"} value={pw} onChange={(e) => setPw(e.target.value)} placeholder="••••••••" required minLength={6} />
                  <button type="button" className="authx-eye" onClick={() => setShow((s) => !s)} aria-label={show ? "Hide password" : "Show password"}>
                    <HugeiconsIcon icon={show ? ViewOffSlashIcon : ViewIcon} size={17} strokeWidth={1.6} />
                  </button>
                </span>
              </label>

              {mode === "signup" ? (
                <>
                  <label className="authx-check">
                    <input type="checkbox" required />
                    <span>
                      I agree to the <Link href="/resources">Terms</Link> and <Link href="/resources">Privacy Policy</Link>.
                    </span>
                  </label>
                  <label className="authx-check">
                    <input type="checkbox" checked={newsletter} onChange={(e) => setNewsletter(e.target.checked)} />
                    <span>
                      Send me Bimz Hair news, new arrivals and offers. <em className="authx-optout">You can unsubscribe anytime.</em>
                    </span>
                  </label>
                </>
              ) : null}

              {error ? <p className="authx-error" role="alert">{error}</p> : null}
              {notice ? <p className="authx-notice">{notice}</p> : null}

              <button type="submit" className="authx-submit" disabled={busy}>
                {busy ? "Please wait…" : mode === "signin" ? "Sign in" : "Create account"}
                <HugeiconsIcon icon={ArrowRight01Icon} size={16} strokeWidth={2} />
              </button>
            </form>

            <div className="authx-alt">
              {mode === "signin" ? (
                <>
                  New to Bimz? <button type="button" onClick={() => setMode("signup")}>Create an account</button>
                </>
              ) : (
                <>
                  Already have an account? <button type="button" onClick={() => setMode("signin")}>Sign in</button>
                </>
              )}
            </div>
            <p className="authx-note">Secured by Supabase. Your account syncs your saved pieces, builds and consultations across devices.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
