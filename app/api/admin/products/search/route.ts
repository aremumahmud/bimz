import { NextResponse } from "next/server";
import { getStaffUser } from "@/lib/authz";
import { searchProductVariants } from "@/lib/shopify/adminProducts";

export const runtime = "nodejs";

// Staff-only product/variant search for the order builder.
export async function GET(req: Request) {
  const staff = await getStaffUser();
  if (!staff) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const q = new URL(req.url).searchParams.get("q")?.trim() ?? "";
  if (q.length < 2) return NextResponse.json({ variants: [] });
  try {
    const variants = await searchProductVariants(q);
    return NextResponse.json({ variants });
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 502 });
  }
}
