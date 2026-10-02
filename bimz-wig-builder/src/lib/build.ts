import type { SkinTone } from "@/lib/render";
import {
  type Colour,
  type Highlights,
  type Texture,
} from "@/data/library";

export type BaseType = "Lace front" | "13x6 frontal" | "6x6 closure" | "Full lace";
export type Density = "Natural 130%" | "Full 150%" | "Extra full 180%";
export type CapSize = "XS 20.5\"" | "S 21.5\"" | "M 22.5\"" | "L 23.5\"" | "Custom (measured at fitting)";

export interface Selections {
  skinTone: SkinTone;
  texture: Texture;
  lengthInches: number;
  colour: Colour;
  highlights: Highlights | null;
  base: BaseType | null;
  siliconeStrips: boolean;
  gluelessBand: boolean;
  medicalCap: boolean;
  density: Density | null;
  capSize: CapSize | null;
  touched: number[];
}

export const textures: Texture[] = [
  "Silky straight",
  "Yaki straight",
  "Kinky straight",
  "Body wave",
  "Deep wave",
  "Curly",
];

export const colours: { name: Colour; swatch: string }[] = [
  { name: "Natural 1B", swatch: "#1F1B1A" },
  { name: "Jet black", swatch: "#0B0B0D" },
  { name: "Dark brown", swatch: "#3B2317" },
  { name: "Chestnut", swatch: "#6E4326" },
  { name: "Honey blonde", swatch: "#C79355" },
  { name: "Ash blonde", swatch: "#C4B49A" },
  { name: "Reddish blonde", swatch: "#A85B37" },
  { name: "Salt & pepper", swatch: "#5C5A5E" },
  { name: "Grey", swatch: "#A9A6AC" },
];

export const highlightOptions: Highlights[] = ["None", "Subtle", "Balayage", "Money piece"];
export const baseOptions: BaseType[] = ["Lace front", "13x6 frontal", "6x6 closure", "Full lace"];
export const densityOptions: Density[] = ["Natural 130%", "Full 150%", "Extra full 180%"];
export const capSizeOptions: CapSize[] = [
  "XS 20.5\"",
  "S 21.5\"",
  "M 22.5\"",
  "L 23.5\"",
  "Custom (measured at fitting)",
];

export const stepTitles = [
  "Skin tone",
  "Texture",
  "Length",
  "Colour",
  "Highlights",
  "Base & cap",
  "Density",
  "Cap size",
];

export const defaultSelections: Selections = {
  skinTone: "Medium",
  texture: "Silky straight",
  lengthInches: 14,
  colour: "Natural 1B",
  highlights: null,
  base: null,
  siliconeStrips: false,
  gluelessBand: false,
  medicalCap: false,
  density: null,
  capSize: null,
  touched: [],
};

export function completedSteps(s: Selections): number {
  return s.touched.length;
}

/** Estimate — always presented as a range, confirmed at consultation. */
export function estimate(s: Selections): { low: number; high: number; mid: number } {
  let total = 900;
  if (s.lengthInches > 14) total += (s.lengthInches - 14) * 60;
  if (s.colour !== "Natural 1B") total += 150;
  if (s.highlights && s.highlights !== "None") total += 120;
  if (s.base === "Full lace") total += 250;
  if (s.base === "13x6 frontal") total += 150;
  if (s.density === "Extra full 180%") total += 100;
  return {
    mid: total,
    low: Math.round((total * 0.9) / 5) * 5,
    high: Math.round((total * 1.1) / 5) * 5,
  };
}

export function formatMoney(n: number): string {
  return "$" + n.toLocaleString("en-US");
}

export function guideLine(s: Selections): string {
  const last = s.touched[s.touched.length - 1];
  switch (last) {

    case 0:
      return "Good — we'll preview every piece on that tone. Texture next.";
    case 1:
      return "Lovely. Now the length — 14 to 18 inches is our most-worn range.";
    case 2:
      return `${s.lengthInches}" sits beautifully. Colour next — natural 1B is the easiest to live with.`;
    case 3:
      return "Beautiful choice. Highlights are optional; subtle lights add depth without much upkeep.";
    case 4:
      return "Noted. The base decides how the hairline sits — lace front suits most people.";
    case 5:
      return "Good. Density is about fullness, not length — natural 130% looks closest to your own hair.";
    case 6:
      return "Almost there. Cap size last — if you're unsure, choose custom and we'll measure at your fitting.";
    case 7:
      return "That's your piece. Send it to us whenever you're ready — nothing is confirmed until we speak.";
    default:
      return "Start by choosing the skin tone closest to yours — it's how you'll judge each colour against skin. Everything begins from our base unit: natural 1B, silky straight, 14 inches.";
  }
}

export function selectionRows(s: Selections): { label: string; value: string }[] {
  const extras = [
    s.siliconeStrips ? "silicone strips" : null,
    s.gluelessBand ? "glueless band" : null,
    s.medicalCap ? "medical-grade cap" : null,
  ].filter(Boolean) as string[];

  return [
    { label: "Skin tone", value: s.touched.includes(0) ? s.skinTone : "choose" },
    { label: "Texture", value: s.touched.includes(1) ? s.texture : "choose" },
    { label: "Length", value: s.touched.includes(2) ? `${s.lengthInches}"` : "choose" },
    { label: "Colour", value: s.touched.includes(3) ? s.colour : "choose" },
    { label: "Highlights", value: s.highlights ?? "choose" },
    {
      label: "Base & cap",
      value: s.base ? [s.base, ...extras].join(" · ") : "choose",
    },
    { label: "Density", value: s.density ?? "choose" },
    { label: "Cap size", value: s.capSize ?? "choose" },
  ];
}

export function shopifyPermalink(s: Selections): string {
  const props: Record<string, string> = {
    "Skin tone": s.skinTone,
    Texture: s.texture,
    Length: `${s.lengthInches}"`,
    Colour: s.colour,
    Highlights: s.highlights ?? "None",
    Base: s.base ?? "Lace front",
    "Silicone strips": s.siliconeStrips ? "Yes" : "No",
    "Glueless band": s.gluelessBand ? "Yes" : "No",
    "Medical-grade cap": s.medicalCap ? "Yes" : "No",
    Density: s.density ?? "Natural 130%",
    "Cap size": s.capSize ?? "Custom (measured at fitting)",
  };
  const query = Object.entries(props)
    .map(([k, v]) => `properties[${encodeURIComponent(k)}]=${encodeURIComponent(v)}`)
    .join("&");
  return `https://bimzhair.com/cart/add?id=CUSTOM_WIG_VARIANT_ID&quantity=1&${query}`;
}

const STORAGE_KEY = "bimz-live-build";

export function storeBuild(s: Selections) {
  if (typeof window === "undefined") return;
  window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(s));
}

export function readBuild(): Selections | null {
  if (typeof window === "undefined") return null;
  const raw = window.sessionStorage.getItem(STORAGE_KEY);
  if (!raw) return null;
  try {
    return { ...defaultSelections, ...(JSON.parse(raw) as Selections) };
  } catch {
    return null;
  }
}

export function makeShareCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 4; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return `BIMZ-${out}`;
}

/** Review/finish view: show every value, filling in the base unit defaults. */
export function finalRows(s: Selections): { label: string; value: string }[] {
  const extras = [
    s.siliconeStrips ? "silicone strips" : null,
    s.gluelessBand ? "glueless band" : null,
    s.medicalCap ? "medical-grade cap" : null,
  ].filter(Boolean) as string[];

  return [
    { label: "Skin tone", value: s.skinTone },
    { label: "Texture", value: s.texture },
    { label: "Length", value: `${s.lengthInches}"` },
    { label: "Colour", value: s.colour },
    { label: "Highlights", value: s.highlights ?? "None" },
    { label: "Base & cap", value: [s.base ?? "Lace front", ...extras].join(" · ") },
    { label: "Density", value: s.density ?? "Natural 130%" },
    { label: "Cap size", value: s.capSize ?? "Custom (measured at fitting)" },
  ];
}
