import { NextResponse } from "next/server";
import { createCheckout, type CheckoutLine } from "@/lib/shopify/cart";
import { createClient } from "@/lib/supabase/server";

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
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getUser();
    email = data.user?.email ?? undefined;
  } catch {
    /* not signed in — proceed as guest */
  }

  try {
    const { checkoutUrl } = await createCheckout(lines, email);
    return NextResponse.json({ checkoutUrl });
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 502 });
  }
}
