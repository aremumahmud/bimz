// Prompt builder for the wig image renders — ported from the Bimz prototype.
import type { Colour, Highlights, Selections, SkinTone, Texture } from "@/lib/wigBuilderLegacy";

export interface RenderSpec {
  skinTone: SkinTone;
  texture: Texture;
  lengthInches: number;
  colour: Colour;
  highlights: Highlights;
}

export function specOf(s: Selections): RenderSpec {
  return {
    skinTone: s.skinTone,
    texture: s.texture,
    lengthInches: s.lengthInches,
    colour: s.colour,
    highlights: s.highlights ?? "None",
  };
}

export function renderKey(spec: RenderSpec): string {
  return [spec.skinTone, spec.texture, spec.lengthInches, spec.colour, spec.highlights].join("|");
}

export function fileNameFor(key: string): string {
  return (
    key
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") + ".png"
  );
}

/** The house base: natural 1B, silky straight, 14". Rendered once per skin tone, reused as the reference. */
export function isBaseSpec(spec: RenderSpec): boolean {
  return (
    spec.texture === "Silky straight" &&
    spec.lengthInches === 14 &&
    spec.colour === "Natural 1B" &&
    spec.highlights === "None"
  );
}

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

/** Shared hair-realism note — the hair must look real even though the head is a doll. */
const HAIR_REALISM =
  "The hair is the hero and must be hyper-realistic: individual visible strands, a natural hairline and " +
  "realistic roots, soft flyaways and baby hairs, genuine dimension and light-catching shine, natural " +
  "movement and fall — indistinguishable from real human hair, not plastic doll hair.";

/** Editing prompt — used when a reference base image is supplied (keeps the mannequin fixed). */
export function editPrompt(spec: RenderSpec): string {
  return [
    "Same mannequin display head, same pose, same plain light grey studio background and same black tank top.",
    `Change the wig to: ${spec.texture.toLowerCase()} texture, ${spec.lengthInches} inches long (${lengthPhrase(spec.lengthInches)}), ${spec.colour.toLowerCase()} colour, ${highlightPhrase(spec.highlights)}.`,
    HAIR_REALISM,
    "Soft even studio lighting, photographic quality. Do not change the head, skin tone, background or clothing.",
  ].join(" ");
}

/** Full-scene prompt — used when there is no reference image (text-to-image). */
export function scenePrompt(spec: RenderSpec): string {
  return [
    `A studio product photograph of a smooth, featureless matte mannequin display head-and-shoulders bust (a clearly artificial doll form, blank sculpted face, no facial features) with a ${spec.skinTone.toLowerCase()} finish, wearing a plain black tank top, on a plain light grey studio background with soft even lighting.`,
    `The mannequin wears a ${spec.colour.toLowerCase()} ${spec.texture.toLowerCase()} human-hair wig, ${spec.lengthInches} inches long (${lengthPhrase(spec.lengthInches)}), ${highlightPhrase(spec.highlights)}.`,
    HAIR_REALISM,
    "Front view, centred, the wig neatly framing the head, photographic quality.",
  ].join(" ");
}
