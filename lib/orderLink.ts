import "server-only";
import crypto from "crypto";

// Ties a Shopify order to the Bimz account that started the checkout, whatever
// email the shopper then types (or Shop Pay fills in). /api/checkout puts
// `<userId>.<signature>` on the cart as the hidden `_bimz_user` attribute; the
// orders webhook reads it back from note_attributes. The HMAC stops anyone from
// crafting a cart that files their order under someone else's account.

const ATTR = "_bimz_user";
const secret = () => process.env.ORDER_LINK_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const sign = (userId: string) => crypto.createHmac("sha256", secret()).update(`bimz-order-link:${userId}`).digest("base64url").slice(0, 32);

/** Cart attribute for a signed-in shopper (none for guests or if no secret is set). */
export function orderLinkAttribute(userId: string | null | undefined): { key: string; value: string } | null {
  if (!userId || !secret()) return null;
  return { key: ATTR, value: `${userId}.${sign(userId)}` };
}

/** The account id from an order's note_attributes, if present and correctly signed. */
export function userIdFromOrder(noteAttributes: unknown): string | null {
  if (!Array.isArray(noteAttributes) || !secret()) return null;
  const raw = noteAttributes.find((a) => a && (a as { name?: string }).name === ATTR) as { value?: string } | undefined;
  const [userId, sig] = String(raw?.value ?? "").split(".");
  if (!userId || !sig || !/^[0-9a-f-]{36}$/i.test(userId)) return null;
  const want = sign(userId);
  return sig.length === want.length && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(want)) ? userId : null;
}
