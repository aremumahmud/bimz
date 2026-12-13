import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { shopifyAdminFetch, adminConfigured } from "@/lib/shopify/adminClient";

export const runtime = "nodejs";

// Order history for the signed-in user: orders the site linked to this account
// (order_journeys.shopify_order_id, set by the orders webhook from the signed cart
// tag, so Shop Pay or a different checkout email doesn't matter), plus any
// Shopify orders under the account's verified email. Merged, newest first.
const ORDER_FIELDS = /* GraphQL */ `
  id
  name
  processedAt
  displayFinancialStatus
  displayFulfillmentStatus
  currentTotalPriceSet { presentmentMoney { amount currencyCode } }
  lineItems(first: 5) {
    edges { node { title quantity image { url } } }
  }
`;

const ORDERS_BY_ID = /* GraphQL */ `
  query LinkedOrders($ids: [ID!]!) {
    nodes(ids: $ids) { ... on Order { ${ORDER_FIELDS} } }
  }
`;

const ORDERS_QUERY = /* GraphQL */ `
  query CustomerOrders($q: String!) {
    customers(first: 1, query: $q) {
      edges {
        node {
          id
          orders(first: 25, sortKey: CREATED_AT, reverse: true) {
            edges {
              node { ${ORDER_FIELDS} }
            }
          }
        }
      }
    }
  }
`;

type OrderNode = {
  id: string;
  name: string;
  processedAt: string | null;
  displayFinancialStatus: string | null;
  displayFulfillmentStatus: string | null;
  currentTotalPriceSet: { presentmentMoney: { amount: string; currencyCode: string } };
  lineItems: { edges: { node: { title: string; quantity: number; image: { url: string } | null } }[] };
};

type OrdersResponse = {
  customers: {
    edges: {
      node: {
        orders: {
          edges: { node: OrderNode }[];
        };
      };
    }[];
  };
};

const toOrder = (o: OrderNode) => {
  const items = o.lineItems.edges.map((li) => li.node);
  return {
    id: o.id.split("/").pop() ?? "",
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
};

export async function GET() {
  if (!adminConfigured()) return NextResponse.json({ orders: [], configured: false });

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ orders: [] }, { status: 200 });
  const email = auth.user.email_confirmed_at ? auth.user.email?.toLowerCase() : undefined;

  try {
    // 1) Orders the site has linked to this account. Filter by user_id explicitly:
    //    staff can read every journey under RLS, and My Bimz must show only their own.
    const { data: journeys } = await supabase.from("order_journeys").select("shopify_order_id").eq("user_id", auth.user.id).not("shopify_order_id", "is", null).limit(50);
    const ids = [...new Set((journeys ?? []).map((j) => String(j.shopify_order_id)).filter((x) => /^\d+$/.test(x)))].map((id) => `gid://shopify/Order/${id}`);

    const [linked, byEmail] = await Promise.all([
      ids.length ? shopifyAdminFetch<{ nodes: (OrderNode | null)[] }>(ORDERS_BY_ID, { ids }).then((d) => d.nodes.filter((n): n is OrderNode => Boolean(n && n.name))) : Promise.resolve([] as OrderNode[]),
      // 2) Orders under the verified sign-in email.
      email
        ? shopifyAdminFetch<OrdersResponse>(ORDERS_QUERY, { q: `email:"${email.replace(/["\\]/g, "")}"` }).then((d) => (d.customers.edges[0]?.node.orders.edges ?? []).map((e) => e.node))
        : Promise.resolve([] as OrderNode[]),
    ]);

    const seen = new Set<string>();
    const orders = [...linked, ...byEmail]
      .filter((o) => (seen.has(o.name) ? false : (seen.add(o.name), true)))
      .map(toOrder)
      .sort((a, b) => (b.processedAt ?? "").localeCompare(a.processedAt ?? ""));
    return NextResponse.json({ orders });
  } catch (e) {
    return NextResponse.json({ orders: [], error: String(e) }, { status: 200 });
  }
}
