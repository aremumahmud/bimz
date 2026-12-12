"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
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
  ArrowRight02Icon,
  ArrowLeft01Icon,
  RefreshIcon,
  CheckmarkCircle02Icon,
} from "@hugeicons/core-free-icons";

/* Find My Hair — v5 canvas design. Same question tree as before; results now
   deep-link into the shop's URL filters (e.g. /fashion?length=Short,
   /toppers) so an answer lands on a matching view. */

type IconType = typeof FavouriteIcon;
/** `filter` = query params this answer adds to a shop result link. */
type Choice = { label: string; sub?: string; icon: IconType; next: string; filter?: Record<string, string> };
type Question = { id: string; title: string; hint: string; choices: Choice[] };
type Result = { key: string; eyebrow: string; title: string; body: string; cta: string; href: string; filterable?: boolean };

const QUESTIONS: Record<string, Question> = {
  start: {
    id: "start",
    title: "What brings you to Bimz Hair?",
    hint: "Choose the one that feels closest — there's no wrong answer.",
    choices: [
      { label: "Hair loss support", sub: "Medical, alopecia, chemo or thinning", icon: HeartCheckIcon, next: "med_stage" },
      { label: "Personal style", sub: "Wigs and styles for daily wear or occasions", icon: SparklesIcon, next: "fash_need" },
      { label: "A little extra volume", sub: "Toppers and partial coverage", icon: Layers01Icon, next: "result:toppers", filter: { type: "Toppers" } },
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
      { label: "Ready-to-wear wigs", sub: "Shop by length, colour and texture", icon: ShoppingBag02Icon, next: "fash_len", filter: { type: "Wigs" } },
      { label: "Build my own wig", sub: "Choose every detail, then request a quote", icon: Scissor01Icon, next: "result:builder" },
      { label: "Toppers & volume", sub: "Added fullness, natural results", icon: Layers01Icon, next: "result:toppers", filter: { type: "Toppers" } },
      { label: "Rent for an occasion", sub: "A wedding, a shoot, a try-before-you-buy", icon: CalendarCheckIn01Icon, next: "result:rental" },
      { label: "Help me choose", sub: "A quick consultation with our team", icon: CustomerSupportIcon, next: "result:consult" },
    ],
  },
  fash_len: {
    id: "fash_len",
    title: "What length feels like you?",
    hint: "A starting point — you can change your mind anytime.",
    choices: [
      { label: "Short", sub: "Bobs, pixies and fringes", icon: RulerIcon, next: "result:fashion", filter: { length: "Short" } },
      { label: "Mid", sub: "Shoulder-skimming and versatile", icon: RulerIcon, next: "result:fashion", filter: { length: "Mid" } },
      { label: "Long", sub: "Elegant, statement lengths", icon: RulerIcon, next: "result:fashion", filter: { length: "Long,Extra long" } },
      { label: "Not sure yet", sub: "Show me a bit of everything", icon: SparklesIcon, next: "result:fashion" },
    ],
  },
};

const RESULTS: Record<string, Result> = {
  consult: { key: "consult", eyebrow: "Let's talk it through", title: "A free consultation is the easiest next step.", body: "In our Frisco or Oakville studio, or online — whichever feels most comfortable. No pressure, and no wrong questions.", cta: "Book a free consultation", href: "/booking" },
  medical: { key: "medical", eyebrow: "You're in good hands", title: "We'd suggest starting with Medical Support.", body: "Private, judgment-free guidance, comfortable caps, and help with insurance and FSA/HSA. Take your time — nothing here is rushed.", cta: "Enter Medical Support", href: "/medical-support" },
  toppers: { key: "toppers", eyebrow: "Added volume", title: "Toppers are made for exactly this.", body: "Human-hair toppers for lift, volume and crown coverage, in Small, Medium and Large bases. A private fitting helps match the base and colour.", cta: "See toppers", href: "/toppers" },
  fashion: { key: "fashion", eyebrow: "Let's find your look", title: "Fashion & Personal Style is where you'll want to be.", body: "100% human hair, ready to wear — we've opened the collection filtered to what you told us. Change anything once you're in.", cta: "See my matches", href: "/fashion", filterable: true },
  builder: { key: "builder", eyebrow: "Make it yours", title: "Build your own wig, exactly to your details.", body: "Choose fit, texture, length, colour and more, review it, then request an estimate. No payment until you've agreed a quote.", cta: "Start building", href: "/builder" },
  rental: { key: "rental", eyebrow: "For the moment", title: "Wig rental might be perfect for you.", body: "Premium hair, fitted and styled for your occasion — then simply returned. A lovely way to try before you commit, too.", cta: "Explore wig rental", href: "/rental" },
};

const MAX_STEPS = 3;
const MATCH_KEY = "bimz-guide-match";

export default function GuideQuiz() {
  // Each step remembers the answer that led away from it (for its filters).
  const [path, setPath] = useState<{ id: string; filter?: Record<string, string> }[]>([]);
  const [current, setCurrent] = useState<string>("start");
  const [saved, setSaved] = useState(false);
  const headRef = useRef<HTMLHeadingElement>(null);
  const firstRender = useRef(true);

  const isResult = current.startsWith("result:");
  const question = isResult ? null : QUESTIONS[current];
  const result = isResult ? RESULTS[current.slice(7)] : null;

  // Move focus to the new question/result so keyboard and screen-reader users follow along.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    headRef.current?.focus({ preventScroll: false });
  }, [current]);

  const answer = (c: Choice) => {
    setPath((p) => [...p, { id: current, filter: c.filter }]);
    setCurrent(c.next);
    setSaved(false);
  };
  const back = () => {
    setPath((p) => {
      const copy = [...p];
      const prev = copy.pop();
      if (prev) setCurrent(prev.id);
      return copy;
    });
    setSaved(false);
  };
  const restart = () => {
    setPath([]);
    setCurrent("start");
    setSaved(false);
  };

  // Merge every answer's filters into the result link.
  const filters = Object.assign({}, ...path.map((p) => p.filter ?? {})) as Record<string, string>;
  const resultHref = result
    ? result.filterable && Object.keys(filters).length
      ? `${result.href}?${new URLSearchParams(filters).toString()}`
      : result.href
    : "/";

  const saveMatch = () => {
    try {
      localStorage.setItem(MATCH_KEY, JSON.stringify({ result: result?.key, href: resultHref, at: Date.now() }));
      setSaved(true);
    } catch {
      setSaved(false);
    }
  };

  const stepIndex = path.length;
  const fill = isResult ? MAX_STEPS : stepIndex;

  return (
    <div className="v5-gq">
      <div className="v5-gq-top">
        <div className="v5-gq-progress" aria-hidden="true">
          {Array.from({ length: MAX_STEPS }).map((_, i) => (
            <span key={i} className={`${i < fill ? "done" : ""}${i === stepIndex && !isResult ? " now" : ""}`} />
          ))}
        </div>
        <span className="v5-gq-step v5tnum">{isResult ? "Your match" : `Question ${stepIndex + 1} of up to ${MAX_STEPS}`}</span>
      </div>

      {question ? (
        <div className="v5-gq-q" key={question.id}>
          <h2 ref={headRef} tabIndex={-1}>{question.title}</h2>
          <p className="v5-gq-hint">{question.hint}</p>
          <ul className="v5-gq-opts">
            {question.choices.map((c, i) => (
              <li key={c.label}>
                <button type="button" onClick={() => answer(c)}>
                  <span className="v5-gq-n v5tnum" aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>
                  <span className="v5-gq-ic" aria-hidden="true"><HugeiconsIcon icon={c.icon} size={20} strokeWidth={1.6} /></span>
                  <span className="v5-gq-tx">
                    <b>{c.label}</b>
                    {c.sub ? <span>{c.sub}</span> : null}
                  </span>
                  <span className="v5-arrowdot" aria-hidden="true"><HugeiconsIcon icon={ArrowRight02Icon} size={16} strokeWidth={1.6} /></span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : result ? (
        <div className="v5-gq-result" key={result.key}>
          <HugeiconsIcon icon={CheckmarkCircle02Icon} size={34} strokeWidth={1.4} />
          <span className="v5-eyebrow v5-accent">{result.eyebrow}</span>
          <h2 ref={headRef} tabIndex={-1}>{result.title}</h2>
          <p>{result.body}</p>
          <div className="v5-actions">
            <Link className="v5btn v5btn-accent" href={resultHref}>
              {result.cta} <HugeiconsIcon icon={ArrowRight02Icon} size={18} strokeWidth={1.5} />
            </Link>
            <button type="button" className={`v5-gq-save${saved ? " on" : ""}`} onClick={saveMatch} aria-live="polite">
              <HugeiconsIcon icon={saved ? CheckmarkCircle02Icon : FavouriteIcon} size={16} strokeWidth={1.7} />
              {saved ? "Saved for next time" : "Save my match"}
            </button>
          </div>
          {result.key !== "consult" ? (
            <Link className="v5ul v5-textlink v5-gq-alt" href="/booking">Or book a free consultation</Link>
          ) : null}
        </div>
      ) : null}

      <div className="v5-gq-foot">
        {path.length > 0 ? (
          <button type="button" className="v5-gq-link" onClick={back}>
            <HugeiconsIcon icon={ArrowLeft01Icon} size={15} strokeWidth={2} /> Back
          </button>
        ) : (
          <Link className="v5-gq-link" href="/fashion">Skip &amp; browse all hair</Link>
        )}
        {path.length > 0 ? (
          <button type="button" className="v5-gq-link" onClick={restart}>
            <HugeiconsIcon icon={RefreshIcon} size={14} strokeWidth={1.8} /> Start over
          </button>
        ) : null}
      </div>
    </div>
  );
}
