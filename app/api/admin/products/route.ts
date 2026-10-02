import { NextResponse } from "next/server";
import { getStaffUser } from "@/lib/authz";
import { updateProduct, deleteProduct } from "@/lib/shopify/adminProducts";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const staff = await getStaffUser();
  if (!staff) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as {
    id?: string;
    title?: string;
    descriptionHtml?: string;
    status?: string;
    productType?: string;
    tags?: string[];
    variantPrices?: { id: string; price: string }[];
  };
  if (!b.id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
  try {
    await updateProduct({ ...b, id: b.id });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 502 });
  }
}

export async function DELETE(req: Request) {
  const staff = await getStaffUser();
  if (staff?.role !== "admin") return NextResponse.json({ error: "Admin only" }, { status: 403 });
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
  try {
    await deleteProduct(id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 502 });
  }
}
