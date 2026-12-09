// Guides shown at /resources/<slug> and listed on /resources.
// Content follows what Bimz actually offers: the builder options in
// lib/wigBuilder.ts (textures, styles, lengths, colours, densities, cap
// constructions, comfort options) and the facts in lib/ai/bimzKnowledge.ts.
// Keep claims general where they depend on the client (coverage, lifespan).

import { BASE_COLORS, COLOR_DETAILS, DENSITIES, LENGTHS, STYLES, TEXTURES } from "@/lib/wigBuilder";

export type GuideSection = {
  h?: string;
  body?: string[];
  list?: string[];
  steps?: { t: string; b: string }[];
  table?: { head: string[]; rows: string[][] };
  swatches?: { name: string; swatch: string; note?: string }[];
  tip?: string;
};

export type Guide = {
  slug: string;
  title: string;
  /** Short card description on /resources */
  desc: string;
  lede: string;
  group: "start" | "wear" | "consult";
  sections: GuideSection[];
  related: { label: string; href: string }[];
};

const COLOUR_NOTES: Record<string, string> = {
  "Natural Black (1B)": "Soft, off-black. Our house base, and the most natural on most skin tones.",
  "Jet Black": "Deep, true black with a glossy finish.",
  "Dark Brown": "Rich espresso. Gentle next to dark and medium skin.",
  "Chestnut Brown": "Warm medium brown with red-gold undertones.",
  "Honey Blonde": "Warm golden blonde, lovely as a full colour or as highlights.",
  "Ash Blonde": "Cool, soft blonde with no brassiness.",
  Burgundy: "Deep wine red that reads dark indoors and glows in daylight.",
  "Salt & Pepper": "A natural grey blend for clients matching their own grey.",
};

const LENGTH_LANDMARK: Record<number, string> = {
  8: "Chin, a short bob",
  10: "Just below the chin",
  12: "Shoulder length",
  14: "Just past the shoulders, our house length",
  16: "Collarbone to upper chest",
  18: "Upper chest",
  20: "Bra strap",
  22: "Mid back",
  24: "Mid to lower back",
  26: "Lower back",
  28: "Waist",
  30: "Below the waist",
};

export const GUIDES: Guide[] = [
  {
    slug: "colour-guide",
    title: "Colour Guide",
    desc: "Our eight base shades, highlight options and how to choose.",
    lede: "Every Bimz piece starts from one of eight base shades, and you can add roots, highlights or balayage. Here's what each one looks like and how to pick yours.",
    group: "start",
    sections: [
      {
        h: "Our base shades",
        body: ["Screens show colour differently, so treat these swatches as a guide. At your consultation we'll match against real hair in natural light."],
        swatches: BASE_COLORS.map((c) => ({ name: c.name, swatch: c.swatch, note: COLOUR_NOTES[c.name] })),
      },
      {
        h: "Colour details",
        body: ["Add one of these on top of your base shade for depth and movement:"],
        list: COLOR_DETAILS.filter((d) => d !== "None").map((d) =>
          d === "Darker roots" ? "Darker roots: a deeper root that grows out naturally and looks like your own hair."
          : d.includes("balayage") ? `${d}: hand-painted, sun-kissed lengths with a soft blend.`
          : d.startsWith("Subtle") ? `${d}: a few fine, face-framing pieces.`
          : d.startsWith("Caramel") ? `${d}: warm, toffee-toned pieces that melt into brown shades.`
          : `${d}: brighter ribbons of colour through the lengths.`,
        ),
      },
      {
        h: "How to choose",
        steps: [
          { t: "Start close to home", b: "If you'd like your piece to pass as your own hair, choose a shade near your natural or most recent colour." },
          { t: "Think about your skin's undertone", b: "Warm shades (Chestnut, Honey) suit golden and olive undertones. Cooler shades (Jet Black, Ash Blonde) suit pink or blue undertones." },
          { t: "Darker roots soften lighter shades", b: "A darker root makes blonde and lighter browns look more natural, especially at the parting." },
          { t: "Matching grey?", b: "Salt & Pepper can be blended to your own grey. Bring a photo or a snipped strand to your consultation." },
        ],
        tip: "Please don't lighten or bleach your piece at home. 100% human hair can be coloured, but it's best done in the studio so the lace and knots stay safe.",
      },
    ],
    related: [
      { label: "Design your colour in the custom builder", href: "/builder" },
      { label: "Hair, texture & density", href: "/resources/hair-texture-density" },
      { label: "Book a free consultation", href: "/consult" },
    ],
  },
  {
    slug: "length-guide",
    title: "Length Guide",
    desc: "From an 8\" bob to 30\" waist length, where each length falls.",
    lede: "Wig lengths are measured from the top of the head to the ends, with the hair pulled straight. Here's roughly where each length falls.",
    group: "start",
    sections: [
      {
        h: "Where each length falls",
        body: ["Based on an average height and a straight style. Your own height, shoulders and parting will move these a little."],
        table: { head: ["Length", "Falls around"], rows: LENGTHS.map((l) => [`${l}"`, LENGTH_LANDMARK[l] ?? ""]) },
      },
      {
        h: "Curls and waves look shorter",
        body: ["The more curl, the shorter it looks. As a rule of thumb:"],
        list: [
          "Body Wave: looks about 1–2 inches shorter than straight.",
          "Soft Curl and Bounce: about 2–3 inches shorter.",
          "Curly: about 3–4 inches shorter, so go a size up if you want the length to show.",
        ],
      },
      {
        h: "Choosing a length",
        list: [
          "New to wigs? 12–16 inches is easy to manage and looks natural.",
          "Longer lengths (22 inches and up) need a little more care: more brushing, and a braid or loose plait for sleep-free storage.",
          "For medical pieces, many clients choose a length close to their own before hair loss. It can feel more like you.",
        ],
        tip: "Not sure? Rent a length first, or try on pieces at your consultation.",
      },
    ],
    related: [
      { label: "Rent a wig to try a length", href: "/rental" },
      { label: "Shop fashion wigs by length", href: "/fashion" },
      { label: "Size & fit", href: "/size-guide" },
    ],
  },
  {
    slug: "hair-texture-density",
    title: "Hair, Texture & Density",
    desc: "Human hair, Silky vs Yaki vs Kinky, curl patterns and fullness.",
    lede: "Every Bimz wig and topper is made with 100% human hair. Texture, curl pattern and density are what make a piece look like yours.",
    group: "start",
    sections: [
      {
        h: "Why human hair",
        list: [
          "Moves, shines and feels like natural hair.",
          "Can be heat-styled at moderate temperatures, so you can curl or straighten it.",
          "Lasts longer than synthetic hair with good care.",
          "Can be cut and shaped to your face at your fitting.",
        ],
      },
      {
        h: "Textures",
        table: {
          head: ["Texture", "What it's like", "Good for"],
          rows: TEXTURES.map((t) =>
            t === "Silky" ? [t, "Smooth, sleek and glossy", "A polished look; straight and wavy styles"]
            : t === "Yaki" ? [t, "Slightly coarse, like relaxed or blow-dried natural hair", "Blending with relaxed hair; a natural, less shiny finish"]
            : [t, "Fuller and textured, like natural afro hair", "Blending with natural hair; volume and body"],
          ),
        },
      },
      {
        h: "Styles and curl patterns",
        list: STYLES.map((s) =>
          s === "Straight" ? "Straight: sleek from root to tip."
          : s === "Body Wave" ? "Body Wave: loose, S-shaped waves with soft movement."
          : s === "Soft Curl" ? "Soft Curl: relaxed curls that loosen through the day."
          : s === "Bounce" ? "Bounce: springy, defined curls with lift."
          : "Curly: tighter, fuller curls for maximum volume.",
        ),
      },
      {
        h: "Density (how full it is)",
        table: {
          head: ["Density", "Looks like"],
          rows: DENSITIES.map((d) =>
            d.startsWith("Natural") ? [d, "Everyday natural fullness. Lighter and cooler to wear; most natural for medical clients."]
            : d.startsWith("Full") ? [d, "A little extra body. Our most popular choice."]
            : d.startsWith("Extra") ? [d, "Glamorous, high-volume. Heavier and warmer to wear."]
            : [d, "We'll recommend a density at your consultation."],
          ),
        },
        tip: "Lighter densities are usually more comfortable for sensitive scalps and long days.",
      },
      {
        h: "Lace and caps",
        body: ["Lace front, frontal, closure and full lace caps change how the hairline looks and how freely you can part. Our Size & Fit page compares each cap side by side."],
      },
    ],
    related: [
      { label: "Compare cap types (Size & Fit)", href: "/size-guide" },
      { label: "Colour guide", href: "/resources/colour-guide" },
      { label: "Design a custom wig", href: "/builder" },
    ],
  },
  {
    slug: "wig-care",
    title: "Caring for Your Wig",
    desc: "Washing, drying, styling and storing, step by step.",
    lede: "A little care keeps your piece soft, shiny and comfortable for much longer. Here's our simple routine.",
    group: "wear",
    sections: [
      {
        h: "How often to wash",
        body: ["About every 8–10 wears, or sooner if you use a lot of product, work out, or live somewhere hot and humid. Washing too often dries the hair out."],
      },
      {
        h: "Washing, step by step",
        steps: [
          { t: "Detangle first", b: "Gently brush from the ends up to the roots with a wide-tooth comb or wig brush." },
          { t: "Rinse in cool to lukewarm water", b: "Hold the hair facing downwards and let the water run from roots to ends. Never rub or twist." },
          { t: "Shampoo gently", b: "Use a sulphate-free shampoo. Smooth it down the hair with your palms, avoiding the lace and knots." },
          { t: "Condition the lengths", b: "Condition from mid-lengths to ends, keeping it off the cap so the knots don't loosen. Leave for a few minutes, then rinse." },
          { t: "Pat, don't rub", b: "Press out water with a soft towel, then air-dry on a wig stand." },
        ],
      },
      {
        h: "Styling with heat",
        list: [
          "Always use a heat protectant first.",
          "Keep tools at a moderate heat. Human hair can't grow back, so damage stays.",
          "Let the hair dry fully before heat-styling.",
          "Curly and wavy styles: refresh with water and a light leave-in instead of heat when you can.",
        ],
      },
      {
        h: "Everyday care",
        list: [
          "Take your piece off before sleeping, showering or swimming.",
          "Store it on a wig stand or in its box, away from sun and heat.",
          "Keep long pieces in a loose braid when stored, so they don't tangle.",
          "Avoid heavy oils near the cap. They can loosen knots and stain the lace.",
        ],
        tip: "Free aftercare: book a wash & style, repair or fit adjustment any time.",
      },
    ],
    related: [
      { label: "Book an aftercare visit", href: "/booking?purpose=aftercare" },
      { label: "Care accessories", href: "/accessories" },
      { label: "Wearing & securing your wig", href: "/resources/wearing-your-wig" },
    ],
  },
  {
    slug: "wearing-your-wig",
    title: "Wearing & Securing Your Wig",
    desc: "Wig caps, grips, glueless bands and silicone strips explained.",
    lede: "A secure, comfortable fit is what lets you forget you're wearing it. Here are the options, from no glue at all to the most secure hold.",
    group: "wear",
    sections: [
      {
        h: "Putting it on",
        steps: [
          { t: "Prepare your hair or scalp", b: "Flatten your own hair into cornrows or a low bun, or start with a clean, dry scalp." },
          { t: "Add a wig cap or grip", b: "A cap keeps your hair neat; a grip band adds comfort and stops slipping." },
          { t: "Place it from front to back", b: "Line the front up just above your natural hairline, then pull it back over the crown." },
          { t: "Adjust and secure", b: "Tighten the adjustable straps, check the ear tabs sit evenly, then add your chosen securement." },
        ],
      },
      {
        h: "Ways to secure it",
        table: {
          head: ["Option", "How it works", "Best for"],
          rows: [
            ["Adjustable straps & combs", "Built into the cap and tightened to your size", "Everyday wear; most clients"],
            ["Wig grip band", "A soft velvet band worn under the wig that grips both", "Comfort, sensitive scalps, no glue"],
            ["Glueless band", "An adjustable elastic band sewn into the cap", "Wearing it straight away, glue-free"],
            ["Silicone strips", "Soft silicone inside the cap for extra hold without adhesive", "Medical clients with little or no hair; active days"],
            ["Medical-grade cap", "A soft comfort lining for sensitive scalps", "Chemotherapy, alopecia and sensitive skin"],
          ],
        },
        tip: "You can ask for silicone strips, a glueless band or a medical-grade cap in the custom builder (step 2), or at your fitting.",
      },
      {
        h: "Comfort tips",
        list: [
          "If it feels tight, loosen the straps a notch. A cap shouldn't leave marks or cause headaches.",
          "Give a sensitive scalp a break: take the wig off for a few hours a day when you can.",
          "Something rubbing or slipping? Come in for a free fit adjustment.",
        ],
      },
    ],
    related: [
      { label: "Size & fit", href: "/size-guide" },
      { label: "Wig caps & grips", href: "/accessories" },
      { label: "Medical & hair loss support", href: "/medical-support" },
    ],
  },
  {
    slug: "consultation-guide",
    title: "Your Consultation Guide",
    desc: "What happens at a consultation, and how to prepare.",
    lede: "Consultations are free, private and with no obligation, in the Frisco or Oakville studio or by video. Here's what to expect and how to get the most from it.",
    group: "consult",
    sections: [
      {
        h: "Before you come",
        steps: [
          { t: "Book a time", b: "Choose in person or virtual. We confirm by email, with a private link to change your time." },
          { t: "Fill in the short intake", b: "Medical clients complete a pre-consultation intake so we can prepare. It takes a few minutes." },
          { t: "Send a few photos", b: "We may email a prep form asking for photos of your hair and any looks you love." },
          { t: "Measure if you can", b: "Virtual clients: a soft tape and the steps on our Size & Fit page help us suggest a cap size." },
        ],
      },
      {
        h: "What to bring",
        list: [
          "Photos of styles, colours or your hair before hair loss.",
          "A loved one, if you'd like the support.",
          "Your insurance or Medicaid details, if you're hoping to use them.",
          "Any questions. Nothing is too small to ask.",
        ],
      },
      {
        h: "During your consultation",
        list: [
          "We start by listening: your hair story, your lifestyle and what you'd love to feel.",
          "We look at your hair or scalp and take your measurements.",
          "You try on pieces and see textures, lengths and colours up close.",
          "We talk through ready-to-wear and custom options, and what each costs.",
        ],
      },
      {
        h: "Afterwards",
        list: [
          "For a custom piece, Bimpe sends a personal quote by email, which you can accept, decline or ask about.",
          "Medical clients sign the fitting consents online before the fitting.",
          "Once your piece is ready, we fit it, cut and style it to you, and check in about five days later.",
        ],
        tip: "There's no charge to reschedule. Just give us 24 hours' notice.",
      },
    ],
    related: [
      { label: "Book a consultation", href: "/consult" },
      { label: "Medical & hair loss support", href: "/medical-support" },
      { label: "Insurance, Medicaid & payment", href: "/policies/insurance-guide" },
    ],
  },
];

export const guideBySlug: Record<string, Guide> = Object.fromEntries(GUIDES.map((g) => [g.slug, g]));
