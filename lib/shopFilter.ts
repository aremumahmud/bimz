import type { CatalogProduct } from "@/lib/catalog";

// Best-effort filter for the storefront chip bars. Structured metafields (colour,
// texture) are sparse, so each chip matches against a combined haystack of the
// fields we do have (name, meta, length, colour, texture, description). Length
// chips also match the derived `length` bucket directly. "All" matches everything.

const KEYWORDS: Record<string, string[]> = {
  // length
  Short: ["short"],
  Mid: ["mid"],
  Long: ["long"],
  "Extra long": ["extra long"],
  Toppers: ["topper"],
  // texture / style
  Straight: ["straight"],
  Wavy: ["wavy", "wave"],
  Curly: ["curly", "curl"],
  Fringe: ["fringe", "bang"],
  Bob: ["bob"],
  // colour
  Blonde: ["blonde", "blond"],
  Brown: ["brown", "chestnut", "auburn", "honey"],
  Black: ["black", "jet"],
  Dark: ["dark", "black", "jet", "espresso"],
  Grey: ["grey", "gray", "silver", "salt"],
  Highlights: ["highlight", "balayage", "ombre"],
  // construction (medical)
  "Lace front": ["lace front", "lace", "frontal", "13x4", "13x6", "4x4", "5x5", "13x6"],
  "Cap XS–L": ["cap", "petite", "average", "large", " xs", " s ", " m ", " l "],
};

const LENGTH_BUCKETS: Record<string, string> = {
  Short: "Short",
  Mid: "Mid",
  Long: "Long",
  "Extra long": "Extra long",
  Toppers: "Toppers",
};

function haystack(p: CatalogProduct): string {
  return [p.name, p.meta, p.length, p.colour, p.texture, p.description]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

export function matchChip(p: CatalogProduct, chip: string): boolean {
  if (!chip || chip === "All") return true;
  // Length chips: trust the derived length bucket first.
  const bucket = LENGTH_BUCKETS[chip];
  if (bucket && p.length === bucket) return true;
  const words = KEYWORDS[chip];
  if (!words) return haystack(p).includes(chip.toLowerCase());
  const hay = haystack(p);
  return words.some((w) => hay.includes(w));
}
