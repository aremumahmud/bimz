"use client";

import { useState } from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import AuthGate from "@/components/AuthGate";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  FavouriteIcon,
  SparklesIcon,
  Layers01Icon,
  BubbleChatIcon,
  ShoppingBag02Icon,
  Scissor01Icon,
  CalendarCheckIn01Icon,
  CustomerSupportIcon,
  RulerIcon,
  InvoiceIcon,
  HeartCheckIcon,
  ArrowUpRight01Icon,
  ArrowLeft01Icon,
  RefreshIcon,
  CheckmarkCircle02Icon,
} from "@hugeicons/core-free-icons";

type IconType = typeof FavouriteIcon;
type Choice = { label: string; sub?: string; icon: IconType; next: string };
type Question = { id: string; title: string; hint: string; choices: Choice[] };
type Result = {
  key: string;
  accent: "purple" | "rose";
  eyebrow: string;
  title: string;
  body: string;
  cta: string;
  href: string;
};

const QUESTIONS: Record<string, Question> = {
  start: {
    id: "start",
    title: "What brings you to Bimz Hair?",
    hint: "Choose the one that feels closest — there's no wrong answer.",
    choices: [
      { label: "Hair loss support", sub: "Medical, alopecia, chemo or thinning", icon: HeartCheckIcon, next: "med_stage" },
      { label: "Everyday beauty", sub: "Wigs and styles for daily wear or occasions", icon: SparklesIcon, next: "fash_need" },
      { label: "A little extra volume", sub: "Toppers and partial coverage", icon: Layers01Icon, next: "result:fashion" },
      { label: "I'm not sure yet", sub: "I'd like to talk it through with someone", icon: BubbleChatIcon, next: "result:consult" },
    ],
  },
  med_stage: {
    id: "med_stage",
    title: "Where are you in your hair-loss journey?",
    hint: "This helps us suggest the right cap construction and level of support.",
    choices: [
      { label: "Just starting", sub: "Recently diagnosed or beginning treatment", icon: HeartCheckIcon, next: "med_pref" },
      { label: "Currently in treatment", sub: "Looking for comfort and a natural look now", icon: FavouriteIcon, next: "med_pref" },
      { label: "Ongoing or permanent", sub: "Alopecia or long-term thinning", icon: SparklesIcon, next: "med_pref" },
      { label: "Supporting someone else", sub: "Shopping for a loved one", icon: CustomerSupportIcon, next: "result:consult" },
    ],
  },
  med_pref: {
    id: "med_pref",
    title: "What matters most to you right now?",
    hint: "We'll lead with this at your private consultation.",
    choices: [
      { label: "Comfort on a sensitive scalp", sub: "Soft, glueless, lightweight caps", icon: FavouriteIcon, next: "result:medical" },
      { label: "The most natural look", sub: "Realistic hairline and movement", icon: SparklesIcon, next: "result:medical" },
      { label: "Help with insurance / FSA", sub: "Paperwork and what to ask", icon: InvoiceIcon, next: "result:medical" },
      { label: "I'd rather talk it through", sub: "A gentle, no-pressure conversation", icon: BubbleChatIcon, next: "result:consult" },
    ],
  },
  fash_need: {
    id: "fash_need",
    title: "What are you looking for?",
    hint: "You can always explore everything once you're in.",
    choices: [
      { label: "Ready-to-wear wigs", sub: "Shop by length, colour and texture", icon: ShoppingBag02Icon, next: "fash_len" },
      { label: "Build my own wig", sub: "Choose every detail, from cap to colour", icon: Scissor01Icon, next: "result:builder" },
      { label: "Toppers & volume", sub: "Added fullness, natural results", icon: Layers01Icon, next: "result:fashion" },
      { label: "Rent for an occasion", sub: "A wedding, a shoot, a try-before-you-buy", icon: CalendarCheckIn01Icon, next: "result:rental" },
      { label: "Help me choose", sub: "A quick consultation with our team", icon: CustomerSupportIcon, next: "result:consult" },
    ],
  },
  fash_len: {
    id: "fash_len",
    title: "What length feels like you?",
    hint: "A starting point — you can change your mind anytime.",
    choices: [
      { label: "Short", sub: "Bobs, pixies and fringes", icon: RulerIcon, next: "result:fashion" },
      { label: "Mid", sub: "Shoulder-skimming and versatile", icon: RulerIcon, next: "result:fashion" },
      { label: "Long", sub: "Elegant, statement lengths", icon: RulerIcon, next: "result:fashion" },
      { label: "Not sure yet", sub: "Show me a bit of everything", icon: SparklesIcon, next: "result:fashion" },
    ],
  },
};

const RESULTS: Record<string, Result> = {
  consult: { key: "consult", accent: "rose", eyebrow: "Let's talk it through", title: "A free consultation is the easiest next step.", body: "In our Frisco studio or online — whichever feels most comfortable. No pressure, and no wrong questions.", cta: "Book a Free Consultation", href: "/booking" },
  medical: { key: "medical", accent: "purple", eyebrow: "You're in good hands", title: "We'd suggest starting with Medical Support.", body: "Private, judgment-free guidance, comfortable caps, and help with insurance and FSA/HSA. Take your time — nothing here is rushed.", cta: "Enter Medical Support", href: "/medical" },
  fashion: { key: "fashion", accent: "purple", eyebrow: "Let's find your look", title: "Fashion & Everyday Hair is where you'll want to be.", body: "Shop by length, colour and texture — 100% human hair, ready to wear or built to your details.", cta: "Enter Fashion", href: "/fashion" },
  builder: { key: "builder", accent: "rose", eyebrow: "Make it yours", title: "Build your own wig, exactly to your details.", body: "Fit, texture, length, colour and more — see it come together before you order, with our guidance the whole way.", cta: "Start Building", href: "/builder" },
  rental: { key: "rental", accent: "purple", eyebrow: "For the moment", title: "Wig rental might be perfect for you.", body: "Premium hair, fitted and styled for your occasion — then simply returned. A lovely way to try before you commit, too.", cta: "Explore Wig Rental", href: "/rental" },
};

const MAX_STEPS = 3;

export default function GuideQuiz() {
  const { user } = useAuth();
  const [path, setPath] = useState<string[]>([]);
  const [current, setCurrent] = useState<string>("start");
  const [gate, setGate] = useState(false);
  const [savedMatch, setSavedMatch] = useState(false);

  const saveMatch = () => {
    if (!user) {
      setGate(true);
      return;
    }
    setSavedMatch(true);
    try {
      localStorage.setItem("bimz-guide-match", current.slice(7));
    } catch {
      /* ignore */
    }
  };

  const isResult = current.startsWith("result:");
  const question = isResult ? null : QUESTIONS[current];
  const result = isResult ? RESULTS[current.slice(7)] : null;

  const answer = (next: string) => {
    setPath((p) => [...p, current]);
    setCurrent(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const back = () => {
    setPath((p) => {
      const copy = [...p];
      const prev = copy.pop();
      if (prev) setCurrent(prev);
      return copy;
    });
  };
  const restart = () => {
    setPath([]);
    setCurrent("start");
  };

  const stepIndex = path.length; // questions answered so far
  const fill = isResult ? MAX_STEPS : stepIndex;

  return (
    <div className="gqx-card">
      <div className="gqx-top">
        <div className="gqx-progress" aria-hidden="true">
          {Array.from({ length: MAX_STEPS }).map((_, i) => (
            <span key={i} className={`gqx-seg${i < fill ? " done" : ""}${i === stepIndex && !isResult ? " now" : ""}`} />
          ))}
        </div>
        <span className="gqx-step">
          {isResult ? "Your match" : `Question ${stepIndex + 1}`}
        </span>
      </div>

      {question ? (
        <div className="gqx-q" key={question.id}>
          <h2>{question.title}</h2>
          <p className="gqx-hint">{question.hint}</p>
          <div className="gqx-opts">
            {question.choices.map((c) => (
              <button type="button" className="gqx-opt" key={c.label} onClick={() => answer(c.next)}>
                <span className="gqx-opt-ic" aria-hidden="true">
                  <HugeiconsIcon icon={c.icon} size={20} strokeWidth={1.7} />
                </span>
                <span className="gqx-opt-tx">
                  <b>{c.label}</b>
                  {c.sub ? <span>{c.sub}</span> : null}
                </span>
                <HugeiconsIcon icon={ArrowUpRight01Icon} size={16} strokeWidth={2} />
              </button>
            ))}
          </div>
        </div>
      ) : result ? (
        <div className="gqx-result" key={result.key}>
          <span className={`gqx-result-ic ${result.accent}`} aria-hidden="true">
            <HugeiconsIcon icon={CheckmarkCircle02Icon} size={34} strokeWidth={1.5} />
          </span>
          <div className={`eyebrow ${result.accent === "rose" ? "rose" : ""}`}>{result.eyebrow}</div>
          <h2>{result.title}</h2>
          <p>{result.body}</p>
          <div className="gqx-result-cta">
            <Link className={`gqx-go ${result.accent}`} href={result.href}>
              {result.cta}
              <HugeiconsIcon icon={ArrowUpRight01Icon} size={16} strokeWidth={2} />
            </Link>
            <button type="button" className={`gqx-save${savedMatch ? " on" : ""}`} onClick={saveMatch}>
              <HugeiconsIcon icon={savedMatch ? CheckmarkCircle02Icon : FavouriteIcon} size={15} strokeWidth={1.8} />
              {savedMatch ? "Saved to My Bimz" : "Save my match"}
            </button>
          </div>
          <Link className="gqx-alt" href="/booking">
            Or book a consultation
          </Link>
        </div>
      ) : null}

      <div className="gqx-foot">
        {path.length > 0 ? (
          <button type="button" className="gqx-back" onClick={back}>
            <HugeiconsIcon icon={ArrowLeft01Icon} size={15} strokeWidth={2} />
            Back
          </button>
        ) : (
          <Link className="gqx-back" href="/fashion">
            Skip &amp; browse all hair
          </Link>
        )}
        {path.length > 0 ? (
          <button type="button" className="gqx-restart" onClick={restart}>
            <HugeiconsIcon icon={RefreshIcon} size={14} strokeWidth={1.8} />
            Start over
          </button>
        ) : null}
      </div>

      <AuthGate
        open={gate}
        onClose={() => setGate(false)}
        title="Create an account to save your match"
        body="Sign in or create a free account to keep your Find My Hair result in My Bimz — ready when you come back."
      />
    </div>
  );
}
