import "server-only";
import { shopifyAdminFetch } from "@/lib/shopify/adminClient";
import { createAdminClient } from "@/lib/supabase/admin";
import { carrierTrackingUrl, trackingUrl } from "@/lib/shipmentTracking";
import { siteUrl } from "@/lib/journey/notify";

// One order for My Bimz → Orders → (order). Only returned to its owner: an order
// the webhook linked to this account, or one placed with the account's verified
// email. Everything else is "not found" (no hint that the order exists).

const MONEY = "presentmentMoney { amount currencyCode }";
const ORDER_QUERY = /* GraphQL */ `
  query OrderDetail($id: ID!) {
    order(id: $id) {
      id name processedAt cancelledAt email statusPageUrl
      displayFinancialStatus displayFulfillmentStatus
      customer { email }
      subtotalPriceSet { ${MONEY} }
      totalShippingPriceSet { ${MONEY} }
      totalTaxSet { ${MONEY} }
      totalDiscountsSet { ${MONEY} }
      currentTotalPriceSet { ${MONEY} }
      shippingAddress { name address1 address2 city province zip country }
      shippingLine { title }
      lineItems(first: 50) {
        nodes { title variantTitle quantity image { url } originalUnitPriceSet { ${MONEY} } product { handle } }
      }
      fulfillments(first: 10) { status displayStatus createdAt trackingInfo(first: 5) { company number url } }
    }
  }
`;

type Money = { presentmentMoney: { amount: string; currencyCode: string } };
type Raw = {
  order: {
    id: string; name: string; processedAt: string | null; cancelledAt: string | null; email: string | null; statusPageUrl: string | null;
    displayFinancialStatus: string | null; displayFulfillmentStatus: string | null;
    customer: { email: string | null } | null;
    subtotalPriceSet: Money; totalShippingPriceSet: Money; totalTaxSet: Money; totalDiscountsSet: Money; currentTotalPriceSet: Money;
    shippingAddress: { name: string | null; address1: string | null; address2: string | null; city: string | null; province: string | null; zip: string | null; country: string | null } | null;
    shippingLine: { title: string } | null;
    lineItems: { nodes: { title: string; variantTitle: string | null; quantity: number; image: { url: string } | null; originalUnitPriceSet: Money; product: { handle: string } | null }[] };
    fulfillments: { status: string; displayStatus: string | null; createdAt: string; trackingInfo: { company: string | null; number: string | null; url: string | null }[] }[];
  } | null;
};

export type OrderStep = { key: string; label: string; done: boolean; current: boolean; note?: string };

export type OrderDetail = {
  id: string;
  name: string;
  placedAt: string | null;
  cancelled: boolean;
  payment: string;
  currency: string;
  subtotal: number;
  shipping: number;
  tax: number;
  discounts: number;
  total: number;
  shippingMethod: string | null;
  address: string[];
  items: { title: string; variant: string | null; quantity: number; image: string | null; price: number; href: string | null }[];
  steps: OrderStep[];
  tracking: { label: string; number: string | null; url: string | null }[];
  statusPageUrl: string | null;
};

const amt = (m: Money | null | undefined) => Number(m?.presentmentMoney.amount ?? 0);

/** Our customer timeline: Placed → Being prepared → On its way → Delivered. */
function stepsFor(fulfilment: string | null, shopifyFulfilled: boolean, cancelled: boolean): OrderStep[] {
  const rank: Record<string, number> = {
    confirmed: 0, paid: 1, in_production: 1, supplier_pending: 1, supplier_confirmed: 1, received: 1, quality_check: 1, approved: 1, ready_for_dispatch: 1,
    dispatched: 2, in_transit: 2, delivered: 3,
  };
  let at = fulfilment && fulfilment in rank ? rank[fulfilment] : shopifyFulfilled ? 2 : 0;
  if (cancelled) at = -1;
  const labels: [string, string, string][] = [
    ["placed", "Order placed", "We've received your order and payment."],
    ["preparing", "Being prepared", "Your piece is being made, checked and styled."],
    ["shipped", "On its way", "Your order has left the studio."],
    ["delivered", "Delivered", "Enjoy it, and tell us how it fits."],
  ];
  return labels.map(([key, label, note], i) => ({ key, label, note, done: i <= at, current: i === at }));
}

export async function getOrderForUser(orderId: string, user: { id: string; email?: string | null; emailConfirmed: boolean }): Promise<OrderDetail | null> {
  if (!/^\d{1,20}$/.test(orderId)) return null;
  const db = createAdminClient();

  const [{ data: journey }, data] = await Promise.all([
    db.from("order_journeys").select("id, user_id, fulfilment_status").eq("shopify_order_id", orderId).maybeSingle(),
    shopifyAdminFetch<Raw>(ORDER_QUERY, { id: `gid://shopify/Order/${orderId}` }).catch(() => ({ order: null }) as Raw),
  ]);
  const o = data.order;
  if (!o) return null;

  // Ownership: linked to this account, or placed with its verified email.
  const email = user.emailConfirmed ? user.email?.trim().toLowerCase() : undefined;
  const orderEmails = [o.email, o.customer?.email].filter(Boolean).map((e) => e!.trim().toLowerCase());
  const owns = journey?.user_id === user.id || (email ? orderEmails.includes(email) : false);
  if (!owns) return null;

  // Our own tracking page (shipments table) first, then Shopify's tracking numbers.
  const tracking: OrderDetail["tracking"] = [];
  if (journey?.id) {
    const { data: ships } = await db.from("shipments").select("id, carrier, tracking_number").eq("order_journey_id", journey.id).order("created_at");
    for (const s of ships ?? []) {
      const carrier = carrierTrackingUrl(s.carrier, s.tracking_number);
      tracking.push({ label: s.carrier || "Tracking", number: s.tracking_number, url: carrier?.url ?? trackingUrl(siteUrl(), s.id) });
    }
  }
  for (const f of o.fulfillments) {
    for (const t of f.trackingInfo) {
      if (t.number && tracking.some((x) => x.number === t.number)) continue;
      if (t.number || t.url) tracking.push({ label: t.company || "Tracking", number: t.number, url: t.url });
    }
  }

  const a = o.shippingAddress;
  const address = a
    ? [a.name, a.address1, a.address2, [a.city, a.province, a.zip].filter(Boolean).join(", "), a.country].filter((x): x is string => Boolean(x && x.trim()))
    : [];

  return {
    id: orderId,
    name: o.name,
    placedAt: o.processedAt,
    cancelled: Boolean(o.cancelledAt),
    payment: (o.displayFinancialStatus || "").replace(/_/g, " ").toLowerCase(),
    currency: o.currentTotalPriceSet.presentmentMoney.currencyCode,
    subtotal: amt(o.subtotalPriceSet),
    shipping: amt(o.totalShippingPriceSet),
    tax: amt(o.totalTaxSet),
    discounts: amt(o.totalDiscountsSet),
    total: amt(o.currentTotalPriceSet),
    shippingMethod: o.shippingLine?.title ?? null,
    address,
    items: o.lineItems.nodes.map((li) => ({
      title: li.title,
      variant: li.variantTitle && li.variantTitle !== "Default Title" ? li.variantTitle : null,
      quantity: li.quantity,
      image: li.image?.url ?? null,
      price: amt(li.originalUnitPriceSet),
      href: li.product?.handle ? `/product/${li.product.handle}` : null,
    })),
    steps: stepsFor(journey?.fulfilment_status ?? null, o.displayFulfillmentStatus === "FULFILLED", Boolean(o.cancelledAt)),
    tracking,
    statusPageUrl: o.statusPageUrl,
  };
}
