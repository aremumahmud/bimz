import "server-only";
import { shopifyAdminFetch } from "./adminClient";

// Discount/sale creation via the Shopify Admin API (code-based basic discount).
// Token needs write_discounts. The store stays the source of truth; the code is
// what the customer enters at checkout.

const productGid = (id: string) => (id.startsWith("gid://") ? id : `gid://shopify/Product/${id}`);

const CREATE = /* GraphQL */ `
  mutation DiscountCreate($basicCodeDiscount: DiscountCodeBasicInput!) {
    discountCodeBasicCreate(basicCodeDiscount: $basicCodeDiscount) {
      codeDiscountNode { id codeDiscount { ... on DiscountCodeBasic { title status codes(first: 1) { nodes { code } } } } }
      userErrors { field message }
    }
  }
`;

export async function createPercentageDiscount(opts: {
  title: string;
  code: string;
  percent: number; // 1–99
  productIds?: string[]; // empty/undefined → applies to all products
  startsAt?: string | null; // ISO
  endsAt?: string | null; // ISO
}): Promise<{ id: string; code: string; title: string; status: string }> {
  const items =
    opts.productIds && opts.productIds.length
      ? { products: { productsToAdd: opts.productIds.map(productGid) } }
      : { all: true };

  const basicCodeDiscount: Record<string, unknown> = {
    title: opts.title,
    code: opts.code,
    startsAt: opts.startsAt || new Date().toISOString(),
    customerSelection: { all: true },
    customerGets: {
      value: { percentage: Math.max(0.01, Math.min(0.99, opts.percent / 100)) },
      items,
    },
    appliesOncePerCustomer: false,
  };
  if (opts.endsAt) basicCodeDiscount.endsAt = opts.endsAt;

  const data = await shopifyAdminFetch<{
    discountCodeBasicCreate: {
      codeDiscountNode: { id: string; codeDiscount: { title: string; status: string; codes: { nodes: { code: string }[] } } } | null;
      userErrors: { field: string[]; message: string }[];
    };
  }>(CREATE, { basicCodeDiscount });

  const errs = data.discountCodeBasicCreate.userErrors;
  if (errs?.length) throw new Error(errs.map((e) => e.message).join("; "));
  const node = data.discountCodeBasicCreate.codeDiscountNode;
  if (!node) throw new Error("Shopify returned no discount.");
  return {
    id: node.id,
    code: node.codeDiscount.codes.nodes[0]?.code ?? opts.code,
    title: node.codeDiscount.title,
    status: node.codeDiscount.status,
  };
}
