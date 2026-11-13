// Single source of truth for how Bimz products are categorised, so the admin
// create/edit forms, the product list badge, and the storefront all agree.
//
// Two independent axes:
//   1. Wig CATEGORY (length/kind) — stored as Shopify `productType` + a length
//      `tag`, matching the store's existing data ("mid wig" + tag "mid").
//   2. Wig TYPE (medical vs fashion) — the canonical signal is membership in the
//      Shopify collection with handle `medical` (what the storefront reads). We
//      MIRROR it as a `medical` tag so the admin list can badge it cheaply and
//      so it's queryable. Create/edit keep the collection and the tag in sync.

export const MEDICAL_TAG = "medical";
export const MEDICAL_COLLECTION_HANDLE = process.env.SHOPIFY_MEDICAL_COLLECTION || "medical";

export type WigCategory = {
  value: string; // form value
  label: string; // human label
  productType: string; // Shopify productType to set
  tag: string; // length tag to set (drives storefront "shop by length")
};

// Mirrors the store's existing productTypes/tags (see probe of the live store).
export const WIG_CATEGORIES: WigCategory[] = [
  { value: "short", label: "Short wig", productType: "short wig", tag: "short" },
  { value: "mid", label: "Mid wig", productType: "mid wig", tag: "mid" },
  { value: "long", label: "Long wig", productType: "long wig", tag: "long" },
  { value: "extra-long", label: "Extra long wig", productType: "extra long", tag: "extra long" },
  { value: "toppers", label: "Topper", productType: "Toppers", tag: "toppers" },
  { value: "accessories", label: "Accessory", productType: "accessorie", tag: "accessories" },
];

const ALL_CATEGORY_TAGS = WIG_CATEGORIES.map((c) => c.tag);

/** Is this product medical? True if it carries the medical tag (mirror of the collection). */
export function isMedical(tags: string[] | null | undefined): boolean {
  return (tags ?? []).some((t) => t.trim().toLowerCase() === MEDICAL_TAG);
}

/** Best-guess wig category for an existing product, from productType then tags. */
export function categoryOf(productType: string | null | undefined, tags: string[] | null | undefined): WigCategory | null {
  const pt = (productType ?? "").trim().toLowerCase();
  const byType = WIG_CATEGORIES.find((c) => c.productType.toLowerCase() === pt);
  if (byType) return byType;
  const lower = (tags ?? []).map((t) => t.trim().toLowerCase());
  return WIG_CATEGORIES.find((c) => lower.includes(c.tag)) ?? null;
}

/**
 * Reconcile a desired (category, medical) choice against an existing tag list:
 * drop any stale category/medical tags, then add the chosen ones. Returns the
 * final tag array (order-stable, de-duped). Pass productType separately.
 */
export function applyTaxonomy(
  existingTags: string[],
  opts: { categoryValue?: string | null; medical?: boolean },
): { tags: string[]; productType: string | null } {
  const chosen = opts.categoryValue ? WIG_CATEGORIES.find((c) => c.value === opts.categoryValue) ?? null : null;
  // Strip tags this function owns so we don't leave contradictions behind.
  const owned = new Set<string>([...ALL_CATEGORY_TAGS, MEDICAL_TAG].map((t) => t.toLowerCase()));
  const kept = existingTags.filter((t) => !owned.has(t.trim().toLowerCase()));
  const out = [...kept];
  if (chosen) out.push(chosen.tag);
  if (opts.medical) out.push(MEDICAL_TAG);
  // de-dupe, keep first occurrence
  const seen = new Set<string>();
  const tags = out.filter((t) => { const k = t.trim().toLowerCase(); if (!k || seen.has(k)) return false; seen.add(k); return true; });
  return { tags, productType: chosen ? chosen.productType : null };
}
