import type { Colour, Highlights, Texture } from "@/data/library";

/** Skin tone of the mannequin the piece is previewed on — named by shade. */
export type SkinTone =
  | "Porcelain"
  | "Fair"
  | "Light"
  | "Light-medium"
  | "Medium"
  | "Tan"
  | "Deep"
  | "Rich deep";

export const skinToneNames: SkinTone[] = [
  "Porcelain",
  "Fair",
  "Light",
  "Light-medium",
  "Medium",
  "Tan",
  "Deep",
  "Rich deep",
];

export const skinTones: { name: SkinTone; swatch: string; baseImage: string }[] = [
  { name: "Porcelain", swatch: "#F6E3D8", baseImage: "/wigs/base_tone_porcelain.jpg" },
  { name: "Fair", swatch: "#F1D5C0", baseImage: "/wigs/base_tone_fair.jpg" },
  { name: "Light", swatch: "#E8C3A5", baseImage: "/wigs/base_tone_light.jpg" },
  { name: "Light-medium", swatch: "#D9A98B", baseImage: "/wigs/base_tone_light_medium.jpg" },
  { name: "Medium", swatch: "#C48A66", baseImage: "/wigs/base_tone_medium.jpg" },
  { name: "Tan", swatch: "#A96B4A", baseImage: "/wigs/base_tone_tan.jpg" },
  { name: "Deep", swatch: "#7A4A31", baseImage: "/wigs/base_tone_deep.jpg" },
  { name: "Rich deep", swatch: "#4E2E20", baseImage: "/wigs/base_tone_rich_deep.jpg" },
];

export const DEFAULT_TONE: SkinTone = "Medium";


export interface RenderSpec {
  skinTone: SkinTone;
  texture: Texture;
  lengthInches: number;
  colour: Colour;
  highlights: Highlights;
}

export function baseImageFor(tone: SkinTone): string {
  return skinTones.find((t) => t.name === tone)?.baseImage ?? skinTones[2]!.baseImage;
}

export function renderKey(spec: RenderSpec): string {
  return [spec.skinTone, spec.texture, spec.lengthInches, spec.colour, spec.highlights].join("|");
}

/** Where each length falls on the body, spelled out for the image model. */
export function lengthPhrase(inches: number): string {
  if (inches <= 8) return "ends at the chin";
  if (inches <= 12) return "ends at the jaw and neck";
  if (inches <= 16) return "ends at the shoulder";
  if (inches <= 20) return "ends at the chest";
  if (inches <= 24) return "falls below the chest";
  if (inches <= 28) return "falls to the waist";
  return "falls below the waist";
}

function highlightPhrase(h: Highlights): string {
  switch (h) {
    case "Subtle":
      return "subtle fine highlights through the mid-lengths";
    case "Balayage":
      return "balayage — colour painted softly from the mid-lengths to the ends";
    case "Money piece":
      return "a money piece — two lighter front sections framing the face";
    default:
      return "no highlights, one solid shade";
  }
}

export function buildPrompt(spec: RenderSpec): string {
  return [
    "Same mannequin, same pose, same plain light grey studio background and same black tank top.",
    `Change the wig to: ${spec.texture.toLowerCase()} texture, ${spec.lengthInches} inches long (${lengthPhrase(spec.lengthInches)}), ${spec.colour.toLowerCase()} colour, ${highlightPhrase(spec.highlights)}.`,
    "Realistic human hair with natural shine, soft even studio lighting, photographic quality.",
    "Do not change the face, skin tone, background or clothing.",
  ].join(" ");
}

/** The four base pictures are photographed slots, not AI renders. */
export function isBaseSpec(spec: RenderSpec): boolean {
  return (
    spec.texture === "Silky straight" &&
    spec.lengthInches === 14 &&
    spec.colour === "Natural 1B" &&
    spec.highlights === "None"
  );
}

/** Combinations warmed on first load so the first demo feels instant. */
export const prewarmSpecs: RenderSpec[] = [
  { skinTone: "Medium", texture: "Yaki straight", lengthInches: 18, colour: "Natural 1B", highlights: "None" },
  { skinTone: "Medium", texture: "Body wave", lengthInches: 22, colour: "Honey blonde", highlights: "Balayage" },
  { skinTone: "Deep", texture: "Silky straight", lengthInches: 24, colour: "Dark brown", highlights: "None" },
  { skinTone: "Deep", texture: "Yaki straight", lengthInches: 18, colour: "Salt & pepper", highlights: "None" },
  { skinTone: "Light", texture: "Body wave", lengthInches: 18, colour: "Chestnut", highlights: "Subtle" },
  { skinTone: "Light", texture: "Deep wave", lengthInches: 14, colour: "Reddish blonde", highlights: "None" },
  { skinTone: "Porcelain", texture: "Curly", lengthInches: 12, colour: "Jet black", highlights: "None" },
  { skinTone: "Porcelain", texture: "Silky straight", lengthInches: 20, colour: "Ash blonde", highlights: "Money piece" },

];

export function fileNameFor(key: string): string {
  return (
    key
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") + ".png"
  );
}
