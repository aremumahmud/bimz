import { NextResponse } from "next/server";
import { createCheckout, type CheckoutLine } from "@/lib/shopify/cart";
import { createClient } from "@/lib/supabase/server";
import { orderLinkAttribute } from "@/lib/orderLink";

export const runtime = "nodejs";

// Builds a Shopify cart from the posted lines and returns the hosted checkout URL.
export async function POST(req: Request) {
  let body: { lines?: { merchandiseId?: string; quantity?: number }[] };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  const lines: CheckoutLine[] = (body.lines ?? [])
    .filter((l) => typeof l.merchandiseId === "string" && (l.quantity ?? 0) > 0)
    .map((l) => ({ merchandiseId: l.merchandiseId as string, quantity: Math.floor(l.quantity as number) }));

  if (!lines.length) {
    return NextResponse.json(
      { error: "No purchasable items. Items priced at consultation can't be checked out online." },
      { status: 400 },
    );
  }

  // Pre-fill the hosted checkout with the signed-in user's email (server-derived).
  let email: string | undefined;
  let userId: string | null = null;
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getUser();
    email = data.user?.email ?? undefined;
    userId = data.user?.id ?? null;
  } catch {
    /* not signed in — proceed as guest */
  }

  // Forward the shopper's IP so Shopify rate-limits per buyer, not per server.
  const buyerIp =
    req.headers.get("cf-connecting-ip") ||
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    undefined;

  try {
    // Where "Back to Bimz" on Shopify's thank-you page should return (this site).
    const returnTo = new URL(req.url).origin;
    // Signed tag so the order lands in this account even if checkout uses another email.
    const link = orderLinkAttribute(userId);
    const { checkoutUrl } = await createCheckout(lines, email, buyerIp, returnTo, link ? [link] : []);
    return NextResponse.json({ checkoutUrl });
  } catch (e) {
    // Log the real cause for us; show shoppers a calm, actionable message.
    console.error("[checkout] cartCreate failed:", e);
    const msg = String(e);
    const friendly = /throttl|HTTP 429|HTTP 430/i.test(msg)
      ? "Checkout is busy right now — please try again in a moment."
      : /sold out|not available|out of stock/i.test(msg)
        ? "One of the pieces in your bag is no longer available. Please review your bag and try again."
        : "We couldn't start secure checkout. Please try again, or call +1 (832) 359-9658 and we'll help.";
    return NextResponse.json({ error: friendly }, { status: 502 });
  }
}
