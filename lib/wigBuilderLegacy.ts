// LEGACY (v1) wig-builder model — kept only for the old AI-render path
// (components/builder/WigPreview.tsx, useWigRender.ts, lib/wigRenderPrompt.ts,
// app/api/render). The live builder uses lib/wigBuilder.ts (v2, aligned to the
// approved 100-preview manifest). Do not use for new code.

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
