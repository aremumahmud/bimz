import "server-only";
import { shopifyAdminFetch } from "./adminClient";

// Revenue + order analytics from Shopify Admin `orders`. All figures are grounded
// in real order records; callers combine with Supabase order_journeys.costs for
// contribution. Labeled "contribution" (never "profit").

const ORDERS_QUERY = /* GraphQL */ `
  query Orders($q: String!, $cursor: String) {
    orders(first: 100, after: $cursor, query: $q, sortKey: CREATED_AT) {
      pageInfo { hasNextPage endCursor }
      edges {
        node {
          name
          createdAt
          displayFinancialStatus
          displayFulfillmentStatus
          currentTotalPriceSet { shopMoney { amount currencyCode } }
          subtotalPriceSet { shopMoney { amount } }
          totalDiscountsSet { shopMoney { amount } }
          totalRefundedSet { shopMoney { amount } }
          customer { id }
          lineItems(first: 20) {
            edges { node { title quantity originalTotalSet { shopMoney { amount } } product { productType } } }
          }
        }
      }
    }
  }
`;

export type OrderRow = {
  name: string;
  createdAt: string;
  financialStatus: string | null;
  fulfillmentStatus: string | null;
  total: number;
  subtotal: number;
  discounts: number;
  refunded: number;
  currency: string;
  customerId: string | null;
  lineItems: { title: string; quantity: number; total: number; productType: string | null }[];
};

/** Fetch orders created on/after `sinceISO` (and optionally before `untilISO`). */
export async function fetchOrders(sinceISO: string, untilISO?: string): Promise<OrderRow[]> {
  let q = `created_at:>=${sinceISO}`;
  if (untilISO) q += ` created_at:<${untilISO}`;
  const out: OrderRow[] = [];
  let cursor: string | null = null;
  do {
    const data: {
      orders: { pageInfo: { hasNextPage: boolean; endCursor: string | null }; edges: { node: RawOrder }[] };
    } = await shopifyAdminFetch(ORDERS_QUERY, { q, cursor });
    for (const { node: o } of data.orders.edges) {
      out.push({
        name: o.name,
        createdAt: o.createdAt,
        financialStatus: o.displayFinancialStatus,
        fulfillmentStatus: o.displayFulfillmentStatus,
        total: num(o.currentTotalPriceSet?.shopMoney?.amount),
        subtotal: num(o.subtotalPriceSet?.shopMoney?.amount),
        discounts: num(o.totalDiscountsSet?.shopMoney?.amount),
        refunded: num(o.totalRefundedSet?.shopMoney?.amount),
        currency: o.currentTotalPriceSet?.shopMoney?.currencyCode ?? "CAD",
        customerId: o.customer?.id ?? null,
        lineItems: o.lineItems.edges.map((e) => ({
          title: e.node.title,
          quantity: e.node.quantity,
          total: num(e.node.originalTotalSet?.shopMoney?.amount),
          productType: e.node.product?.productType ?? null,
        })),
      });
    }
    cursor = data.orders.pageInfo.hasNextPage ? data.orders.pageInfo.endCursor : null;
  } while (cursor);
  return out;
}

type RawOrder = {
  name: string;
  createdAt: string;
  displayFinancialStatus: string | null;
  displayFulfillmentStatus: string | null;
  currentTotalPriceSet?: { shopMoney?: { amount?: string; currencyCode?: string } };
  subtotalPriceSet?: { shopMoney?: { amount?: string } };
  totalDiscountsSet?: { shopMoney?: { amount?: string } };
  totalRefundedSet?: { shopMoney?: { amount?: string } };
  customer?: { id?: string } | null;
  lineItems: { edges: { node: { title: string; quantity: number; originalTotalSet?: { shopMoney?: { amount?: string } }; product?: { productType?: string } | null } }[] };
};

const num = (s?: string) => (s ? Number(s) : 0);

export type RevenueSummary = {
  grossSales: number;
  discounts: number;
  refunds: number;
  netSales: number;
  orders: number;
  avgOrderValue: number;
  currency: string;
};

/** Aggregate a set of orders into a revenue summary. Net = subtotal - refunds. */
export function summariseRevenue(orders: OrderRow[]): RevenueSummary {
  const grossSales = orders.reduce((n, o) => n + o.subtotal + o.discounts, 0);
  const discounts = orders.reduce((n, o) => n + o.discounts, 0);
  const refunds = orders.reduce((n, o) => n + o.refunded, 0);
  const netSales = orders.reduce((n, o) => n + o.subtotal - o.refunded, 0);
  const count = orders.length;
  return {
    grossSales,
    discounts,
    refunds,
    netSales,
    orders: count,
    avgOrderValue: count ? netSales / count : 0,
    currency: orders[0]?.currency ?? "CAD",
  };
}

/** Classify an order as medical / fashion / mixed by its line items' productType. */
export function orderSegment(o: OrderRow): "medical" | "fashion" | "mixed" | "unknown" {
  const types = o.lineItems.map((l) => (l.productType || "").toLowerCase());
  const med = types.some((t) => t.includes("medical"));
  const fash = types.some((t) => t && !t.includes("medical"));
  if (med && fash) return "mixed";
  if (med) return "medical";
  if (fash) return "fashion";
  return "unknown";
}

/** ISO date N days ago (UTC), start of day. */
export function daysAgoISO(days: number): string {
  const now = Date.now();
  const d = new Date(now - days * 24 * 60 * 60 * 1000);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())).toISOString();
}
