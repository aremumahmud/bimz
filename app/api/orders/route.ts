import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { shopifyAdminFetch, adminConfigured } from "@/lib/shopify/adminClient";

export const runtime = "nodejs";

// Order history for the signed-in user, matched by email against Shopify.
// (Login is Supabase; we look up the Shopify customer by that email server-side.)
const ORDERS_QUERY = /* GraphQL */ `
  query CustomerOrders($q: String!) {
    customers(first: 1, query: $q) {
      edges {
        node {
          id
          orders(first: 25, sortKey: CREATED_AT, reverse: true) {
            edges {
              node {
                name
                processedAt
                displayFinancialStatus
                displayFulfillmentStatus
                currentTotalPriceSet { presentmentMoney { amount currencyCode } }
                lineItems(first: 5) {
                  edges { node { title quantity image { url } } }
                }
              }
            }
          }
        }
      }
    }
  }
`;

type OrdersResponse = {
  customers: {
    edges: {
      node: {
        orders: {
          edges: {
            node: {
              name: string;
              processedAt: string | null;
              displayFinancialStatus: string | null;
              displayFulfillmentStatus: string | null;
              currentTotalPriceSet: { presentmentMoney: { amount: string; currencyCode: string } };
              lineItems: { edges: { node: { title: string; quantity: number; image: { url: string } | null } }[] };
            };
          }[];
        };
      };
    }[];
  };
};

export async function GET() {
  if (!adminConfigured()) return NextResponse.json({ orders: [], configured: false });

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  const email = auth.user?.email?.toLowerCase();
  if (!email || !auth.user?.email_confirmed_at) return NextResponse.json({ orders: [] }, { status: 200 });

  try {
    const data = await shopifyAdminFetch<OrdersResponse>(ORDERS_QUERY, { q: `email:"${email.replace(/["\\]/g, "")}"` });
    const customer = data.customers.edges[0]?.node;
    const orders = (customer?.orders.edges ?? []).map((e) => {
      const o = e.node;
      const items = o.lineItems.edges.map((li) => li.node);
      return {
        name: o.name,
        processedAt: o.processedAt,
        financialStatus: o.displayFinancialStatus,
        fulfillmentStatus: o.displayFulfillmentStatus,
        total: Number(o.currentTotalPriceSet.presentmentMoney.amount),
        currency: o.currentTotalPriceSet.presentmentMoney.currencyCode,
        title: items.map((i) => i.title).join(", "),
        image: items.find((i) => i.image)?.image?.url ?? null,
        itemCount: items.reduce((n, i) => n + i.quantity, 0),
      };
    });
    return NextResponse.json({ orders });
  } catch (e) {
    return NextResponse.json({ orders: [], error: String(e) }, { status: 200 });
  }
}
