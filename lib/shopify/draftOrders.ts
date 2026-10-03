import "server-only";
import { shopifyAdminFetch } from "./adminClient";

// Consultant-agreed custom-price orders (spec §8): a Shopify draft order with a
// custom line item priced at the agreed amount → invoiceUrl the customer pays.
// Keeps Shopify as the payment system of record (no second checkout).

const DRAFT_CREATE = /* GraphQL */ `
  mutation DraftCreate($input: DraftOrderInput!) {
    draftOrderCreate(input: $input) {
      draftOrder { id name invoiceUrl totalPrice }
      userErrors { field message }
    }
  }
`;

type DraftCreateResponse = {
  draftOrderCreate: {
    draftOrder: { id: string; name: string; invoiceUrl: string | null; totalPrice: string } | null;
    userErrors: { field: string[]; message: string }[];
  };
};

// A line is either a real Shopify variant (priced by Shopify) or a custom,
// consultant-priced item. `variantId` takes precedence when present.
export type CustomLine = { title?: string; price?: number; quantity?: number; variantId?: string };

/** Create a draft order with variant and/or custom-priced line(s). */
export async function createCustomDraftOrder(params: {
  email?: string;
  lines: CustomLine[];
  note?: string;
}): Promise<{ id: string; name: string; invoiceUrl: string | null; totalPrice: string }> {
  const input: Record<string, unknown> = {
    lineItems: params.lines.map((l) =>
      l.variantId
        ? { variantId: l.variantId, quantity: l.quantity ?? 1 }
        : { title: l.title ?? "Custom item", originalUnitPrice: (l.price ?? 0).toFixed(2), quantity: l.quantity ?? 1, requiresShipping: true },
    ),
    ...(params.email ? { email: params.email } : {}),
    ...(params.note ? { note: params.note } : {}),
    tags: ["bimz-journey", "custom-spec"],
  };
  const data = await shopifyAdminFetch<DraftCreateResponse>(DRAFT_CREATE, { input });
  const errs = data.draftOrderCreate.userErrors;
  if (errs?.length) throw new Error(errs.map((e) => e.message).join("; "));
  const d = data.draftOrderCreate.draftOrder;
  if (!d) throw new Error("Shopify returned no draft order.");
  return d;
}
