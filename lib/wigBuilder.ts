// Custom wig builder model (v2) — aligned to the approved 100-preview manifest
// (lib/wigPreviews.ts). Six steps:
//   1 Category · 2 Fit & cap comfort · 3 Texture, style & length ·
//   4 Colour & highlights · 5 Density, inspiration photo & notes ·
//   6 Review, optional wig name & request an estimate.
//
// QUOTE-REQUEST ONLY: never a price, estimate range or upgrade charge; no cart,
// checkout or invoice. The customer's exact selections go to Bimz for a quote;
// Bimpe confirms the proposed name and the quote. Texture (e.g. Yaki) is kept
// distinct from style (e.g. Straight); highlights are a separate colour detail.

import type { PreviewKey } from "@/lib/wigPreviews";
import { snapCombo } from "./wigCombos";

export type Category = "medical" | "fashion";

export const TEXTURES = ["Silky", "Yaki", "Kinky"] as const;
export const STYLES = ["Straight", "Body Wave", "Soft Curl", "Bounce", "Curly"] as const;
export const LENGTHS = [8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30] as const;
export const BASE_COLORS = [
  { name: "Natural Black (1B)", swatch: "#1F1B1A" },
  { name: "Jet Black", swatch: "#0B0B0D" },
  { name: "Dark Brown", swatch: "#3B2317" },
  { name: "Chestnut Brown", swatch: "#6E4326" },
  { name: "Honey Blonde", swatch: "#C79355" },
  { name: "Ash Blonde", swatch: "#C4B49A" },
  { name: "Burgundy", swatch: "#5E1F2E" },
  { name: "Salt & Pepper", swatch: "#6E6C70" },
] as const;
export const COLOR_DETAILS = [
  "None",
  "Darker roots",
  "Subtle Honey Blonde highlights",
  "Honey Blonde highlights",
  "Caramel highlights",
  "Honey Blonde balayage",
] as const;
export const CAP_CONSTRUCTIONS = ["Lace front", "13x6 frontal", "6x6 closure", "Full lace", "Not sure — advise me"] as const;
export const CAP_SIZES = ['XS 20.5"', 'S 21.5"', 'M 22.5"', 'L 23.5"', "Measure me at my fitting"] as const;
export const DENSITIES = ["Natural 130%", "Full 150%", "Extra full 180%", "Not sure — advise me"] as const;

export type Texture = (typeof TEXTURES)[number];
export type Style = (typeof STYLES)[number];
export type BaseColor = (typeof BASE_COLORS)[number]["name"];
export type ColorDetail = (typeof COLOR_DETAILS)[number];

export interface Selections {
  v: 2;
  category: Category | null;
  // 2 · fit & cap comfort (request-only)
  capConstruction: (typeof CAP_CONSTRUCTIONS)[number] | null;
  capSize: (typeof CAP_SIZES)[number] | null;
  siliconeStrips: boolean;
  gluelessBand: boolean;
  medicalCap: boolean;
  // 3 · texture, style, length (preview key)
  texture: Texture;
  style: Style;
  lengthInches: number;
  // 4 · colour (preview key)
  baseColor: BaseColor;
  colorDetail: ColorDetail;
  // 5 · finishing (request-only)
  density: (typeof DENSITIES)[number] | null;
  notes: string;
  // 6 · optional proposed name (Bimpe approves)
  proposedName: string;
  /** steps (1–5) the customer has actively answered */
  touched: number[];
}

export const STEP_COUNT = 6;
export const STEPS = [
  { n: 1, short: "Category", title: "Medical or fashion?" },
  { n: 2, short: "Fit & cap", title: "Fit & cap comfort" },
  { n: 3, short: "Texture & length", title: "Texture, style & length" },
  { n: 4, short: "Colour", title: "Colour & highlights" },
  { n: 5, short: "Density & notes", title: "Density, inspiration & notes" },
  { n: 6, short: "Review & request", title: "Review & request an estimate" },
] as const;

/** House base: natural 1B, silky straight, 14″. */
export const defaultSelections: Selections = {
  v: 2,
  category: null,
  capConstruction: null,
  capSize: null,
  siliconeStrips: false,
  gluelessBand: false,
  medicalCap: false,
  texture: "Silky",
  style: "Straight",
  lengthInches: 14,
  baseColor: "Natural Black (1B)",
  colorDetail: "None",
  density: null,
  notes: "",
  proposedName: "",
  touched: [],
};

export const HOUSE_BASE = 'natural 1B, silky straight, 14"';

export function swatchOf(name: string): string {
  return BASE_COLORS.find((c) => c.name === name)?.swatch ?? "#3B2317";
}

/** The exact preview-manifest key for the current design (null until a category is chosen). */
export function previewKey(s: Selections): PreviewKey | null {
  if (!s.category) return null;
  return { category: s.category, lengthInches: s.lengthInches, texture: s.texture, style: s.style, baseColor: s.baseColor, colorDetail: s.colorDetail };
}

export function summaryLine(s: Selections): string {
  const detail = s.colorDetail !== "None" ? ` · ${s.colorDetail.toLowerCase()}` : "";
  return `${s.lengthInches}" ${s.texture.toLowerCase()} ${s.style.toLowerCase()} · ${s.baseColor}${detail}`;
}

function extras(s: Selections): string[] {
  return [s.siliconeStrips ? "silicone strips" : null, s.gluelessBand ? "glueless band" : null, s.medicalCap ? "medical-grade cap" : null].filter(Boolean) as string[];
}

export function guideLine(s: Selections): string {
  const t = (n: number) => s.touched.includes(n);
  if (!t(1)) return "First, tell us whether this is a medical or fashion piece — it shapes the cap and comfort options.";
  if (!t(2)) return "Fit and comfort next. Not sure of your size? Choose “Measure me at my fitting”.";
  if (!t(3)) return "Now the shape: texture (how the hair feels) and style (how it falls) are separate choices.";
  if (!t(4)) return "Colour next — highlights and roots are chosen separately from the base shade.";
  if (!t(5)) return "Almost there. Add density, an inspiration photo or notes — all optional.";
  return "That's your design. Review it, name it if you like, and request an estimate — nothing is confirmed until we speak.";
}

/** Short summary rows for the side panel. */
export function selectionRows(s: Selections): { label: string; value: string; chosen: boolean }[] {
  const t = (n: number) => s.touched.includes(n);
  return [
    { label: "Category", value: s.category ? (s.category === "medical" ? "Medical & hair loss" : "Fashion & personal style") : "choose", chosen: !!s.category },
    { label: "Cap", value: [s.capConstruction, s.capSize].filter(Boolean).join(" · ") || "choose", chosen: t(2) },
    { label: "Texture & style", value: `${s.texture} · ${s.style}`, chosen: t(3) },
    { label: "Length", value: `${s.lengthInches}"`, chosen: t(3) },
    { label: "Colour", value: s.colorDetail !== "None" ? `${s.baseColor} · ${s.colorDetail}` : s.baseColor, chosen: t(4) },
    { label: "Density", value: s.density ?? "choose", chosen: !!s.density },
  ];
}

/** Full review list (step 6 + the request sent to Bimz). `step` links back to edit it. */
export function reviewRows(s: Selections): { label: string; value: string; chosen: boolean; step: number }[] {
  const later = "Not chosen — we'll decide together";
  const base = (v: string) => (s.touched.length ? v : `${v} (house base)`);
  return [
    { step: 1, label: "Category", value: s.category ? (s.category === "medical" ? "Medical & hair loss" : "Fashion & personal style") : later, chosen: !!s.category },
    { step: 2, label: "Cap construction", value: s.capConstruction ?? later, chosen: !!s.capConstruction },
    { step: 2, label: "Cap size", value: s.capSize ?? later, chosen: !!s.capSize },
    { step: 2, label: "Comfort options", value: extras(s).join(" · ") || "None", chosen: extras(s).length > 0 },
    { step: 3, label: "Texture", value: s.touched.includes(3) ? s.texture : base(s.texture), chosen: s.touched.includes(3) },
    { step: 3, label: "Style", value: s.touched.includes(3) ? s.style : base(s.style), chosen: s.touched.includes(3) },
    { step: 3, label: "Length", value: s.touched.includes(3) ? `${s.lengthInches}"` : base(`${s.lengthInches}"`), chosen: s.touched.includes(3) },
    { step: 4, label: "Base colour", value: s.touched.includes(4) ? s.baseColor : base(s.baseColor), chosen: s.touched.includes(4) },
    { step: 4, label: "Colour detail", value: s.colorDetail, chosen: s.touched.includes(4) },
    { step: 5, label: "Density", value: s.density ?? later, chosen: !!s.density },
    { step: 5, label: "Notes", value: s.notes.trim() || "—", chosen: !!s.notes.trim() },
    { step: 6, label: "Proposed wig name", value: s.proposedName.trim() ? `${s.proposedName.trim()} (pending Bimpe's approval)` : "—", chosen: !!s.proposedName.trim() },
  ];
}

export function makeShareCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 4; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return `BIMZ-${out}`;
}

/* ---------------- validation + v1 migration ---------------- */

const pick = <T extends string>(v: unknown, allowed: readonly T[]): T | null =>
  typeof v === "string" && (allowed as readonly string[]).includes(v) ? (v as T) : null;

/** Map a v1 (pre-manifest) build onto v2 so saved drafts and account builds keep working. */
function fromV1(o: Record<string, unknown>): Partial<Selections> {
  const tex = String(o.texture ?? "");
  const texture: Texture = /yaki/i.test(tex) ? "Yaki" : /kinky/i.test(tex) ? "Kinky" : "Silky";
  const style: Style = /body wave|deep wave/i.test(tex) ? "Body Wave" : /curly/i.test(tex) ? "Curly" : "Straight";
  const colMap: Record<string, BaseColor> = {
    "Natural 1B": "Natural Black (1B)", "Jet black": "Jet Black", "Dark brown": "Dark Brown", Chestnut: "Chestnut Brown",
    "Honey blonde": "Honey Blonde", "Ash blonde": "Ash Blonde", "Salt & pepper": "Salt & Pepper",
  };
  return {
    category: o.journeyType === "medical" || o.journeyType === "fashion" ? (o.journeyType as Category) : null,
    capConstruction: pick(o.base, CAP_CONSTRUCTIONS),
    texture,
    style,
    baseColor: colMap[String(o.colour)] ?? "Natural Black (1B)",
    colorDetail: "None", // v1 highlight names don't map exactly — ask again rather than guess
    touched: [], // ask the customer to re-confirm on the new steps
  };
}

/** Server/client guard: only known keys with allowed values survive. */
export function sanitizeSelections(input: unknown): Selections {
  const raw = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const o: Record<string, unknown> = raw.v === 2 ? raw : { ...raw, ...fromV1(raw) };
  const len = Number(o.lengthInches);
  const touched = Array.isArray(o.touched) ? [...new Set(o.touched.filter((n): n is number => Number.isInteger(n) && n >= 1 && n <= 5))] : [];
  const text = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\u0000-\u001f]+/g, " ").trim().slice(0, max) : "");
  return snapToPreview({
    v: 2,
    category: o.category === "medical" || o.category === "fashion" ? (o.category as Category) : null,
    capConstruction: pick(o.capConstruction, CAP_CONSTRUCTIONS),
    capSize: pick(o.capSize, CAP_SIZES),
    siliconeStrips: o.siliconeStrips === true,
    gluelessBand: o.gluelessBand === true,
    medicalCap: o.medicalCap === true,
    texture: pick(o.texture, TEXTURES) ?? defaultSelections.texture,
    style: pick(o.style, STYLES) ?? defaultSelections.style,
    lengthInches: (LENGTHS as readonly number[]).includes(len) ? len : defaultSelections.lengthInches,
    baseColor: pick(o.baseColor, BASE_COLORS.map((c) => c.name)) ?? defaultSelections.baseColor,
    colorDetail: pick(o.colorDetail, COLOR_DETAILS) ?? defaultSelections.colorDetail,
    density: pick(o.density, DENSITIES),
    notes: text(o.notes, 1500),
    proposedName: text(o.proposedName, 60),
    touched,
  });
}

/** Keep the design on a combination that exists in the preview pack: any
 *  texture/style/length/colour that no longer leads to a preview moves to the
 *  first available option (canonical order). See lib/wigCombos.ts. */
export function snapToPreview(s: Selections): Selections {
  return snapCombo(s, {
    texture: TEXTURES,
    style: STYLES,
    lengthInches: LENGTHS,
    baseColor: BASE_COLORS.map((c) => c.name),
    colorDetail: COLOR_DETAILS,
  });
}

/* ---------------- local draft + share code ---------------- */

const KEY = "bimz-build-v2";
const KEY_V1 = "bimz-build-v1";
const CODE_KEY = "bimz-build-code-v1";

export function storeBuild(s: Selections) {
  if (typeof window === "undefined") return;
  try { window.localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* ignore */ }
}
export function readBuild(): Selections | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(KEY) ?? window.localStorage.getItem(KEY_V1);
    return raw ? sanitizeSelections(JSON.parse(raw)) : null;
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
