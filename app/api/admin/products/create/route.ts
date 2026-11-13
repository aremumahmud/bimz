import { NextResponse } from "next/server";
import { getStaffUser } from "@/lib/authz";
import { createProduct, updateProduct, uploadProductImage, resolveCollectionId, publishProductToSalesChannels } from "@/lib/shopify/adminProducts";
import { applyTaxonomy, MEDICAL_COLLECTION_HANDLE } from "@/lib/shopify/taxonomy";
import { revalidateStorefront } from "@/lib/revalidateStorefront";

export const runtime = "nodejs";

// Create a product (multipart: fields + optional image file). Staff-gated.
// `category` (short/mid/long/…) sets productType + length tag; `wigType`
// (medical|fashion) sets the medical tag AND joins the medical collection so the
// storefront classifies it correctly. Both stay in sync via lib/shopify/taxonomy.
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

  const category = String(form.get("category") || "").trim() || null;
  const medical = String(form.get("wigType") || "fashion").trim().toLowerCase() === "medical";
  const extraTags = String(form.get("tags") || "").split(",").map((t) => t.trim()).filter(Boolean);
  const { tags, productType } = applyTaxonomy(extraTags, { categoryValue: category, medical });

  try {
    // Resolve the medical collection up-front so a misconfigured store fails loudly
    // rather than silently creating a "medical" product the storefront won't show.
    let collectionsToJoin: string[] | undefined;
    if (medical) {
      const cid = await resolveCollectionId(MEDICAL_COLLECTION_HANDLE);
      if (!cid) {
        return NextResponse.json(
          { error: `Medical collection "${MEDICAL_COLLECTION_HANDLE}" not found in Shopify. Create it (or set SHOPIFY_MEDICAL_COLLECTION) before adding medical products.` },
          { status: 400 },
        );
      }
      collectionsToJoin = [cid];
    }

    const { id, defaultVariantId } = await createProduct({
      title,
      descriptionHtml: String(form.get("descriptionHtml") || "") || undefined,
      status: String(form.get("status") || "DRAFT"),
      productType: productType || undefined,
      tags,
      collectionsToJoin,
    });

    const price = String(form.get("price") || "").trim();
    if (price && defaultVariantId) {
      await updateProduct({ id, variantPrices: [{ id: defaultVariantId, price }] });
    }

    const file = form.get("image");
    if (file && file instanceof File && file.size > 0) {
      await uploadProductImage(id, file, file.name || "image.jpg", file.type || "image/jpeg");
    }

    // Publish to the sales channels so the storefront can actually see it —
    // otherwise an ACTIVE product stays invisible. Best-effort; never blocks create.
    const pub = await publishProductToSalesChannels(id).catch((e) => ({ published: [], errors: [String(e)] }));

    revalidateStorefront();
    return NextResponse.json({ ok: true, id, publishedTo: pub.published, publishWarnings: pub.errors });
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 502 });
  }
}
