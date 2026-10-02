import "server-only";
import { shopifyAdminFetch } from "./adminClient";

// Live inventory read from Shopify (Admin API). Thresholds live in Supabase
// settings; low/out-of-stock is computed here against them.

const INVENTORY_QUERY = /* GraphQL */ `
  query Inventory($cursor: String) {
    products(first: 100, after: $cursor) {
      pageInfo { hasNextPage endCursor }
      edges {
        node {
          title
          productType
          tracksInventory
          variants(first: 20) {
            edges { node { id title sku inventoryQuantity } }
          }
        }
      }
    }
  }
`;

type InventoryResponse = {
  products: {
    pageInfo: { hasNextPage: boolean; endCursor: string | null };
    edges: {
      node: {
        title: string;
        productType: string | null;
        tracksInventory: boolean;
        variants: { edges: { node: { id: string; title: string; sku: string | null; inventoryQuantity: number | null } }[] };
      };
    }[];
  };
};

export type InventoryItem = {
  variantId: string;
  product: string;
  variant: string;
  sku: string | null;
  available: number;
  tracked: boolean;
  productType: string | null;
};

export async function listInventory(): Promise<InventoryItem[]> {
  const out: InventoryItem[] = [];
  let cursor: string | null = null;
  do {
    const data: InventoryResponse = await shopifyAdminFetch<InventoryResponse>(INVENTORY_QUERY, { cursor });
    for (const { node } of data.products.edges) {
      for (const v of node.variants.edges) {
        out.push({
          variantId: v.node.id,
          product: node.title,
          variant: v.node.title === "Default Title" ? "" : v.node.title,
          sku: v.node.sku,
          available: v.node.inventoryQuantity ?? 0,
          tracked: node.tracksInventory,
          productType: node.productType,
        });
      }
    }
    cursor = data.products.pageInfo.hasNextPage ? data.products.pageInfo.endCursor : null;
  } while (cursor);
  return out;
}

export type StockSummary = {
  items: InventoryItem[];
  tracked: number;
  low: InventoryItem[];
  out: InventoryItem[];
  anyTracked: boolean;
};

// ── Inventory write (adjust available quantity) ─────────────────────────
const VARIANT_INV = /* GraphQL */ `
  query VariantInv($id: ID!) {
    productVariant(id: $id) {
      title sku
      product { title }
      inventoryItem {
        id
        inventoryLevels(first: 1) {
          edges { node { location { id name } quantities(names: ["available"]) { name quantity } } }
        }
      }
    }
  }
`;

export type VariantInventory = {
  inventoryItemId: string;
  locationId: string;
  locationName: string;
  available: number;
  product: string;
  variant: string;
};

export async function resolveVariantInventory(variantId: string): Promise<VariantInventory | null> {
  const data = await shopifyAdminFetch<{
    productVariant: {
      title: string;
      product: { title: string };
      inventoryItem: {
        id: string;
        inventoryLevels: { edges: { node: { location: { id: string; name: string }; quantities: { name: string; quantity: number }[] } }[] };
      } | null;
    } | null;
  }>(VARIANT_INV, { id: variantId.startsWith("gid://") ? variantId : `gid://shopify/ProductVariant/${variantId}` });

  const v = data.productVariant;
  const lvl = v?.inventoryItem?.inventoryLevels.edges[0]?.node;
  if (!v?.inventoryItem || !lvl) return null;
  return {
    inventoryItemId: v.inventoryItem.id,
    locationId: lvl.location.id,
    locationName: lvl.location.name,
    available: lvl.quantities.find((q) => q.name === "available")?.quantity ?? 0,
    product: v.product.title,
    variant: v.title === "Default Title" ? "" : v.title,
  };
}

const ADJUST = /* GraphQL */ `
  mutation Adjust($input: InventoryAdjustQuantitiesInput!) {
    inventoryAdjustQuantities(input: $input) {
      inventoryAdjustmentGroup { createdAt }
      userErrors { field message }
    }
  }
`;

/** Adjust a variant's available stock by `delta` (can be negative). Returns new qty. */
export async function adjustVariantInventory(variantId: string, delta: number): Promise<{ product: string; variant: string; before: number; after: number }> {
  const inv = await resolveVariantInventory(variantId);
  if (!inv) throw new Error("Could not resolve inventory for that variant.");
  const r = await shopifyAdminFetch<{ inventoryAdjustQuantities: { userErrors: { message: string }[] } }>(ADJUST, {
    input: {
      name: "available",
      reason: "correction",
      changes: [{ delta, inventoryItemId: inv.inventoryItemId, locationId: inv.locationId }],
    },
  });
  if (r.inventoryAdjustQuantities.userErrors.length) throw new Error(r.inventoryAdjustQuantities.userErrors.map((e) => e.message).join("; "));
  return { product: inv.product, variant: inv.variant, before: inv.available, after: inv.available + delta };
}

/** Summarise stock against a default threshold + per-SKU overrides from settings. */
export function summariseStock(
  items: InventoryItem[],
  opts: { defaultThreshold: number; perSku?: Record<string, number> },
): StockSummary {
  const tracked = items.filter((i) => i.tracked);
  const thr = (i: InventoryItem) => (i.sku && opts.perSku?.[i.sku] != null ? opts.perSku[i.sku] : opts.defaultThreshold);
  const out = tracked.filter((i) => i.available <= 0);
  const low = tracked.filter((i) => i.available > 0 && i.available <= thr(i));
  return { items, tracked: tracked.length, low, out, anyTracked: tracked.length > 0 };
}
