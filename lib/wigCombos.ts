import { PREVIEW_ROWS, type PreviewRow } from "./wigPreviews";

/* The custom builder only offers design combinations that exist in Bimpe's
   preview pack (lib/wigPreviews.ts), so every finished design has a real
   style-reference photo. Choices cascade in this order: each field's options
   are the values still possible given the fields before it. */

export const COMBO_FIELDS = ["category", "texture", "style", "lengthInches", "baseColor", "colorDetail"] as const;
export type ComboField = (typeof COMBO_FIELDS)[number];
export type ComboSel = {
  category: PreviewRow["category"] | null;
  texture: string;
  style: string;
  lengthInches: number;
  baseColor: string;
  colorDetail: string;
};

/** Rows consistent with every field that comes before `field`. A null category
 *  (step 1 not chosen yet) matches both categories. */
function rowsBefore(field: ComboField, sel: ComboSel): PreviewRow[] {
  const prior = COMBO_FIELDS.slice(0, COMBO_FIELDS.indexOf(field));
  return PREVIEW_ROWS.filter((r) => prior.every((f) => (f === "category" && sel.category == null ? true : r[f] === sel[f])));
}

/** Values of `field` that still lead to at least one preview. */
export function availableFor<F extends Exclude<ComboField, "category">>(field: F, sel: ComboSel): Set<ComboSel[F]> {
  return new Set(rowsBefore(field, sel).map((r) => r[field] as ComboSel[F]));
}

/** Move any field that no longer leads to a preview onto the first available
 *  value, following `order` (the builder's canonical option order). */
export function snapCombo<T extends ComboSel>(sel: T, order: { [F in Exclude<ComboField, "category">]: readonly ComboSel[F][] }): T {
  const out = { ...sel };
  for (const f of COMBO_FIELDS) {
    if (f === "category") continue;
    const avail = availableFor(f, out);
    if (!avail.has(out[f] as never)) {
      const first = order[f].find((v) => avail.has(v as never)) ?? [...avail][0];
      if (first !== undefined) (out as ComboSel)[f] = first as never;
    }
  }
  return out;
}
