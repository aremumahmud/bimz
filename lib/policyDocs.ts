// Readable client statements, sourced from the Bimz "doc, forms" set.
export type DocSection = { h?: string; body?: string[]; list?: string[] };
export type PolicyDoc = {
  slug: string;
  eyebrow: string;
  title: string;
  intro: string;
  draft?: boolean;
  sections: DocSection[];
};

export const policyDocs: PolicyDoc[] = [
  {
    slug: "privacy",
    eyebrow: "Privacy",
    title: "Notice of Privacy Practices",
    intro:
      "How medical information about you may be used and disclosed, and how you can get access to it. Please review it carefully.",
    draft: true,
    sections: [
      {
        h: "Our commitment",
        body: [
          "Bimz Hair helps clients choose, fit and care for hair pieces, including medical wigs that may be prescribed and billed to a health plan. We are required by law to keep your protected health information private, to give you this notice, to follow the notice in effect, and to tell you if a breach affects your information.",
        ],
      },
      {
        h: "What we collect",
        list: [
          "Contact & appointment details — name, email, phone, preferred contact method, appointment date and type.",
          "Preferences — style, colour, length, budget, timing, wig experience, inspiration photos you choose to upload.",
          "Health-related information you choose to share — a general description of your hair today, whether treatment timing matters, scalp sensitivities and known material reactions. Always optional.",
          "Fitting information — measurements, cap size, fitting notes and, only with your separate permission, fitting photos.",
          "Billing information — if we bill your plan: plan name, member ID, date of birth, insurance card, prescription/letter, and claim details.",
        ],
      },
      {
        h: "How we use and share it without your written permission",
        list: [
          "To serve you (treatment) — measure and fit you, prepare your piece, and if you ask, speak with your clinician's office about a prescription.",
          "To get paid (payment) — check coverage, send a claim to your plan or Medicaid, answer your plan's questions.",
          "To run our business (operations) — the five-day check-in, quality review, and vetted companies that help run our systems.",
          "When the law requires or allows it — health oversight such as Medicaid audits, court orders, or to prevent a serious threat.",
          "With people involved in your care — a family member or caregiver you bring or name, unless you tell us not to.",
        ],
      },
      {
        h: "When we need your written permission",
        list: [
          "To use your photos, story or words publicly (see the Photo Authorization).",
          "For marketing, or to sell your information — we never sell it.",
          "To share your information for a purpose not described here (see the Health Information Disclosure Authorization).",
        ],
      },
      {
        h: "Your rights",
        list: [
          "See or get a copy of your records, and ask us to correct them.",
          "Ask us to limit what we use or share; if you pay in full yourself, ask us not to share that item with your plan.",
          "Ask us to contact you a particular way, e.g. by email only.",
          "Get a list of certain disclosures, a paper copy of this notice, and choose someone to act for you.",
        ],
      },
      {
        h: "How long we keep information",
        body: [
          "We keep your client record for seven years after your last visit or order, or longer if a plan audit, appeal or legal matter is open. Some items, such as inspiration photos, are deleted sooner.",
        ],
      },
      {
        h: "Questions or concerns",
        body: [
          "Contact Bimpe, owner of Bimz Hair: Frisco, Texas · hello@bimzhair.com. If you believe your privacy rights have been violated, you can complain to us or to the U.S. Dept. of Health & Human Services, Office for Civil Rights. We will not retaliate.",
        ],
      },
    ],
  },
  {
    slug: "insurance-guide",
    eyebrow: "Paying for your hair",
    title: "Insurance, Medicaid & Payment Guide",
    intro:
      "You do not need any documents to book or attend a consultation. Insurance details are only requested after your consultation, if you decide to go ahead and would like us to bill your plan.",
    draft: true,
    sections: [
      {
        h: "Your three options",
        list: [
          "Paying yourself — pay Bimz Hair directly; use HSA/FSA funds and we give you an itemized receipt.",
          "Your health insurance — after your consultation we check coverage and what you may owe, then bill your plan for you; you pay any deductible, co-pay or amount not covered, agreed before you order.",
          "Medicaid — we bill Medicaid where a hair prosthesis is a covered benefit; for covered items we accept Medicaid's payment as payment in full, apart from allowed cost-sharing.",
        ],
      },
      {
        h: "What your plan may ask for",
        list: [
          "Prescription for a cranial/hair prosthesis — from your clinician (often with specific wording and a diagnosis code).",
          "Letter of medical necessity — some plans, and many HSA/FSA administrators.",
          "Pre-authorization — only if your plan requires approval before purchase; we help you check.",
          "Insurance card & details — whenever we bill your plan.",
          "Itemized receipt — for HSA/FSA claims; provided by Bimz Hair.",
        ],
      },
      {
        h: "Good to know",
        body: [
          "Original Medicare generally does not cover wigs. Medicaid, Medicare Advantage and employer plans vary, so we check your specific plan with you.",
        ],
      },
      {
        h: "What happens next",
        list: [
          "At your consultation, tell us how you'd like to pay.",
          "If you'd like us to bill your plan, we send a secure form for your plan details and prescription.",
          "We check coverage and give you an estimate before you order.",
          "You sign the Insurance Billing Authorization & Financial Responsibility form, and we place your order.",
        ],
      },
    ],
  },
  {
    slug: "returns",
    eyebrow: "Policies",
    title: "Appointment, Order & Returns Policy",
    intro: "Consultations, custom orders, deposits, returns and exchanges.",
    draft: true,
    sections: [
      {
        h: "Consultations",
        list: [
          "Consultations are free — in person in Frisco or Oakville, or virtually by Google Meet (Zoom on request).",
          "Please confirm your appointment when we send your reminder, and give at least 24 hours' notice to cancel or reschedule. No charge to cancel or reschedule.",
        ],
      },
      {
        h: "Custom orders & deposits",
        list: [
          "Custom orders are made to your confirmed specification and are final sale.",
          "A 50% deposit confirms a custom order, fully refundable until production starts; the balance is due before your order ships or is collected.",
          "If your plan is paying, the deposit covers only your estimated share; for Medicaid-covered items, no deposit beyond allowed cost-sharing.",
          "Cap size adjustments, custom measurements, ear pieces and securing methods are not refundable.",
        ],
      },
      {
        h: "Returns & exchanges — ready-made pieces",
        list: [
          "Accepted within 5 days of delivery. Items must be as-new, unworn, unaltered, lace uncut, in original packaging with tags. Trying on over a wig cap is fine.",
          "Exchanges are free. Shipping fees aren't refundable; free-shipping orders have $15 deducted from the refund.",
          "For hygiene, a piece with any odour cannot be returned/exchanged, or may incur a $55 restocking fee.",
          "Refunds and exchanges are processed within 3–5 business days of receiving the item.",
        ],
      },
      {
        h: "If something is not right",
        body: [
          "If a piece arrives damaged/faulty, or a custom piece doesn't match your confirmed specification, contact us within 5 days with photos — we'll repair, remake or replace at no cost, including final-sale custom orders. The five-day check-in is a good time to tell us.",
        ],
      },
      {
        h: "Plan-billed orders",
        body: [
          "If your health plan or Medicaid paid for your piece, any refund is shared between you and the plan in line with what each paid, and we let your plan know.",
        ],
      },
    ],
  },
];

export const policyBySlug = Object.fromEntries(policyDocs.map((d) => [d.slug, d]));
