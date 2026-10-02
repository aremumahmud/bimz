import { NextResponse } from "next/server";
import { getAllProducts } from "@/lib/catalog";

export const runtime = "nodejs";
export const revalidate = 300;

// Lightweight product index for client components (search overlay, etc.)
// that can't import the server-only catalog module directly.
export async function GET() {
  try {
    const products = await getAllProducts();
    const index = products.map((p) => ({
      slug: p.slug,
      category: p.category,
      name: p.name,
      price: p.price,
      currency: p.currency,
      length: p.length,
      meta: p.meta,
      image: p.images[0] ?? null,
    }));
    return NextResponse.json({ products: index });
  } catch (e) {
    return NextResponse.json({ products: [], error: String(e) }, { status: 200 });
  }
}
