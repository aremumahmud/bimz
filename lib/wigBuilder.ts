// Wig builder model + pricing logic, ported from the Bimz live-builder prototype.

export type Texture = "Silky straight" | "Yaki straight" | "Kinky straight" | "Body wave" | "Deep wave" | "Curly";
export type Colour =
  | "Natural 1B" | "Jet black" | "Dark brown" | "Chestnut" | "Honey blonde"
  | "Ash blonde" | "Reddish blonde" | "Salt & pepper" | "Grey";
export type Highlights = "None" | "Subtle" | "Balayage" | "Money piece";
export type BaseType = "Lace front" | "13x6 frontal" | "6x6 closure" | "Full lace";
export type Density = "Natural 130%" | "Full 150%" | "Extra full 180%";
export type CapSize = 'XS 20.5"' | 'S 21.5"' | 'M 22.5"' | 'L 23.5"' | "Custom (measured at fitting)";
export type SkinTone = "Porcelain" | "Fair" | "Light" | "Light-medium" | "Medium" | "Tan" | "Deep" | "Rich deep";

export interface Selections {
  journeyType: "fashion" | "medical" | null;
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

export const skinTones: { name: SkinTone; swatch: string }[] = [
  { name: "Porcelain", swatch: "#F6E3D8" },
  { name: "Fair", swatch: "#F1D5C0" },
  { name: "Light", swatch: "#E8C3A5" },
  { name: "Light-medium", swatch: "#D9A98B" },
  { name: "Medium", swatch: "#C48A66" },
  { name: "Tan", swatch: "#A96B4A" },
  { name: "Deep", swatch: "#7A4A31" },
  { name: "Rich deep", swatch: "#4E2E20" },
];

export const textures: Texture[] = ["Silky straight", "Yaki straight", "Kinky straight", "Body wave", "Deep wave", "Curly"];

export const colours: { name: Colour; swatch: string; light: string }[] = [
  { name: "Natural 1B", swatch: "#1F1B1A", light: "#3a332f" },
  { name: "Jet black", swatch: "#0B0B0D", light: "#2a2a30" },
  { name: "Dark brown", swatch: "#3B2317", light: "#5e3d29" },
  { name: "Chestnut", swatch: "#6E4326", light: "#9a6b41" },
  { name: "Honey blonde", swatch: "#C79355", light: "#e0b579" },
  { name: "Ash blonde", swatch: "#C4B49A", light: "#ddd0bc" },
  { name: "Reddish blonde", swatch: "#A85B37", light: "#c8825a" },
  { name: "Salt & pepper", swatch: "#5C5A5E", light: "#9a989d" },
  { name: "Grey", swatch: "#A9A6AC", light: "#cbc9ce" },
];

export const highlightOptions: Highlights[] = ["None", "Subtle", "Balayage", "Money piece"];
export const baseOptions: BaseType[] = ["Lace front", "13x6 frontal", "6x6 closure", "Full lace"];
export const densityOptions: Density[] = ["Natural 130%", "Full 150%", "Extra full 180%"];
export const capSizeOptions: CapSize[] = ['XS 20.5"', 'S 21.5"', 'M 22.5"', 'L 23.5"', "Custom (measured at fitting)"];

// Index 0-7 are the original steps; the journey question is step index 8 (shown first).
export const stepTitles = ["Skin tone", "Texture", "Length", "Colour", "Highlights", "Base & cap", "Density", "Cap size", "Fashion or medical"];
export const STEP_COUNT = 9;

export const defaultSelections: Selections = {
  journeyType: null,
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

export function colourOf(name: Colour) {
  return colours.find((c) => c.name === name) ?? colours[0];
}
export function skinSwatch(name: SkinTone) {
  return skinTones.find((t) => t.name === name)?.swatch ?? "#C48A66";
}

/** Estimate — always a range, confirmed at consultation. */
export function estimate(s: Selections): { low: number; high: number; mid: number } {
  let total = 900;
  if (s.lengthInches > 14) total += (s.lengthInches - 14) * 60;
  if (s.colour !== "Natural 1B") total += 150;
  if (s.highlights && s.highlights !== "None") total += 120;
  if (s.base === "Full lace") total += 250;
  if (s.base === "13x6 frontal") total += 150;
  if (s.density === "Extra full 180%") total += 100;
  if (s.medicalCap) total += 90;
  return { mid: total, low: Math.round((total * 0.9) / 5) * 5, high: Math.round((total * 1.1) / 5) * 5 };
}

export function formatMoney(n: number): string {
  return "$" + n.toLocaleString("en-US");
}

export function guideLine(s: Selections): string {
  const last = s.touched[s.touched.length - 1];
  switch (last) {
    case 0: return "Good — we'll preview every piece on that tone. Texture next.";
    case 1: return "Lovely. Now the length — 14 to 18 inches is our most-worn range.";
    case 2: return `${s.lengthInches}" sits beautifully. Colour next — natural 1B is the easiest to live with.`;
    case 3: return "Beautiful choice. Highlights are optional; subtle lights add depth without much upkeep.";
    case 4: return "Noted. The base decides how the hairline sits — lace front suits most people.";
    case 5: return "Good. Density is about fullness, not length — natural 130% looks closest to your own hair.";
    case 6: return "Almost there. Cap size last — unsure? Choose custom and we'll measure at your fitting.";
    case 7: return "That's your piece. Send it to us whenever you're ready — nothing is confirmed until we speak.";
    case 8: return "Great. Now pick the skin tone closest to yours — it's how you'll judge each colour against skin. Everything builds from our base unit: natural 1B, silky straight, 14 inches.";
    default: return "First, tell us what you're looking for — fashion and everyday, or medical and hair-loss support. Then we build your piece from our base unit.";
  }
}

function extras(s: Selections): string[] {
  return [
    s.siliconeStrips ? "silicone strips" : null,
    s.gluelessBand ? "glueless band" : null,
    s.medicalCap ? "medical-grade cap" : null,
  ].filter(Boolean) as string[];
}

export function selectionRows(s: Selections): { label: string; value: string; chosen: boolean }[] {
  return [
    { label: "Looking for", value: s.journeyType ? (s.journeyType === "medical" ? "Medical & hair-loss" : "Fashion & everyday") : "choose", chosen: !!s.journeyType },
    { label: "Skin tone", value: s.touched.includes(0) ? s.skinTone : "choose", chosen: s.touched.includes(0) },
    { label: "Texture", value: s.touched.includes(1) ? s.texture : "choose", chosen: s.touched.includes(1) },
    { label: "Length", value: s.touched.includes(2) ? `${s.lengthInches}"` : "choose", chosen: s.touched.includes(2) },
    { label: "Colour", value: s.touched.includes(3) ? s.colour : "choose", chosen: s.touched.includes(3) },
    { label: "Highlights", value: s.highlights ?? "choose", chosen: s.highlights != null },
    { label: "Base & cap", value: s.base ? [s.base, ...extras(s)].join(" · ") : "choose", chosen: s.base != null },
    { label: "Density", value: s.density ?? "choose", chosen: s.density != null },
    { label: "Cap size", value: s.capSize ?? "choose", chosen: s.capSize != null },
  ];
}

export function finalRows(s: Selections): { label: string; value: string }[] {
  return [
    { label: "Skin tone", value: s.skinTone },
    { label: "Texture", value: s.texture },
    { label: "Length", value: `${s.lengthInches}"` },
    { label: "Colour", value: s.colour },
    { label: "Highlights", value: s.highlights ?? "None" },
    { label: "Base & cap", value: [s.base ?? "Lace front", ...extras(s)].join(" · ") },
    { label: "Density", value: s.density ?? "Natural 130%" },
    { label: "Cap size", value: s.capSize ?? "Custom (measured at fitting)" },
  ];
}

export function summaryLine(s: Selections): string {
  return `${s.colour} ${s.texture.toLowerCase()} · ${s.lengthInches}"${s.highlights && s.highlights !== "None" ? ` · ${s.highlights.toLowerCase()}` : ""}`;
}

export function makeShareCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 4; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return `BIMZ-${out}`;
}

const KEY = "bimz-build-v1";
const CODE_KEY = "bimz-build-code-v1";
export function storeBuild(s: Selections) {
  if (typeof window === "undefined") return;
  try { window.localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* ignore */ }
}
export function readBuild(): Selections | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    return { ...defaultSelections, ...(JSON.parse(raw) as Selections) };
  } catch { return null; }
}

/** The share code of the last saved build — carried into booking for linkage. */
export function storeBuildCode(code: string) {
  if (typeof window === "undefined") return;
  try { window.localStorage.setItem(CODE_KEY, code); } catch { /* ignore */ }
}
export function readBuildCode(): string | null {
  if (typeof window === "undefined") return null;
  try { return window.localStorage.getItem(CODE_KEY); } catch { return null; }
}
