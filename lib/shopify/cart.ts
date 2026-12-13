import { shopifyFetch } from "./client";

// Buyer market, so the hosted checkout presents the SAME currency the storefront
// shows (USD by default). Must match the @inContext country used for display.
const MARKET_COUNTRY = (process.env.SHOPIFY_PRESENTMENT_COUNTRY || "US").toUpperCase().replace(/[^A-Z]/g, "") || "US";

const CART_CREATE = /* GraphQL */ `
  mutation CartCreate($lines: [CartLineInput!]!, $buyerIdentity: CartBuyerIdentityInput, $attributes: [AttributeInput!]) {
    cartCreate(input: { lines: $lines, buyerIdentity: $buyerIdentity, attributes: $attributes }) {
      cart { id checkoutUrl }
      userErrors { field message }
    }
  }
`;

type CartCreateResponse = {
  cartCreate: {
    cart: { id: string; checkoutUrl: string } | null;
    userErrors: { field: string[]; message: string }[];
  };
};

export type CheckoutLine = { merchandiseId: string; quantity: number };

/** Creates a Shopify cart from variant lines and returns the hosted checkout URL.
 *  When an email is passed, the checkout is pre-filled and the order is tied to it.
 *  `returnTo` (this site's origin) is saved as the hidden `_bimz_return` attribute,
 *  which the "Back to Bimz" checkout extension (shopify-app/) links back to. */
export async function createCheckout(
  lines: CheckoutLine[],
  email?: string,
  buyerIp?: string,
  returnTo?: string,
  extraAttributes: { key: string; value: string }[] = [],
): Promise<{ checkoutUrl: string; cartId: string }> {
  if (!lines.length) throw new Error("No purchasable lines to check out.");
  const data = await shopifyFetch<CartCreateResponse>({
    query: CART_CREATE,
    variables: {
      lines,
      buyerIdentity: { countryCode: MARKET_COUNTRY, ...(email ? { email } : {}) },
      attributes: [...(returnTo ? [{ key: "_bimz_return", value: returnTo }] : []), ...extraAttributes],
    },
    revalidate: 0,
    buyerIp,
  });
  const errs = data.cartCreate.userErrors;
  if (errs?.length) throw new Error(errs.map((e) => e.message).join("; "));
  const cart = data.cartCreate.cart;
  if (!cart) throw new Error("Shopify did not return a cart.");
  return { checkoutUrl: cart.checkoutUrl, cartId: cart.id };
}
