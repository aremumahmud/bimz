import { NextResponse } from "next/server";
import { getStaffUser } from "@/lib/authz";
import { createProduct, updateProduct, uploadProductImage } from "@/lib/shopify/adminProducts";

export const runtime = "nodejs";

// Create a product (multipart: fields + optional image file). Staff-gated.
export async function POST(req: Request) {
  const staff = await getStaffUser();
  if (!staff) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "Expected multipart form data" }, { status: 400 });
  }
  const title = String(form.get("title") || "").trim();
  if (!title) return NextResponse.json({ error: "Title is required" }, { status: 400 });

  try {
    const { id, defaultVariantId } = await createProduct({
      title,
      descriptionHtml: String(form.get("descriptionHtml") || "") || undefined,
      status: String(form.get("status") || "DRAFT"),
      productType: String(form.get("productType") || "") || undefined,
      tags: String(form.get("tags") || "").split(",").map((t) => t.trim()).filter(Boolean),
    });

    const price = String(form.get("price") || "").trim();
    if (price && defaultVariantId) {
      await updateProduct({ id, variantPrices: [{ id: defaultVariantId, price }] });
    }

    const file = form.get("image");
    if (file && file instanceof File && file.size > 0) {
      await uploadProductImage(id, file, file.name || "image.jpg", file.type || "image/jpeg");
    }

    return NextResponse.json({ ok: true, id });
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 502 });
  }
}
