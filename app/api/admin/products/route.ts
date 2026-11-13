import { NextResponse } from "next/server";
import { getStaffUser } from "@/lib/authz";
import { updateProduct, deleteProduct, resolveCollectionId, publishProductToSalesChannels } from "@/lib/shopify/adminProducts";
import { applyTaxonomy, MEDICAL_COLLECTION_HANDLE } from "@/lib/shopify/taxonomy";
import { revalidateStorefront } from "@/lib/revalidateStorefront";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const staff = await getStaffUser();
  if (!staff) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as {
    id?: string;
    title?: string;
    descriptionHtml?: string;
    status?: string;
    category?: string | null;
    medical?: boolean;
    tags?: string[];
    variantPrices?: { id: string; price: string }[];
  };
  if (!b.id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

  // Reconcile category (→ productType + length tag) and medical (→ medical tag +
  // collection membership) from whatever tags the editor sent, so the two axes
  // can never contradict each other.
  const { tags, productType } = applyTaxonomy(b.tags ?? [], { categoryValue: b.category ?? null, medical: b.medical });

  try {
    let collectionsToJoin: string[] | undefined;
    let collectionsToLeave: string[] | undefined;
    if (b.medical !== undefined) {
      const cid = await resolveCollectionId(MEDICAL_COLLECTION_HANDLE);
      if (b.medical) {
        if (!cid) return NextResponse.json({ error: `Medical collection "${MEDICAL_COLLECTION_HANDLE}" not found in Shopify.` }, { status: 400 });
        collectionsToJoin = [cid];
      } else if (cid) {
        collectionsToLeave = [cid];
      }
    }

    await updateProduct({
      id: b.id,
      title: b.title,
      descriptionHtml: b.descriptionHtml,
      status: b.status,
      productType: productType ?? undefined,
      tags,
      collectionsToJoin,
      collectionsToLeave,
      variantPrices: b.variantPrices,
    });

    // Ensure an ACTIVE product is actually on the sales channels — fixes products
    // (like ones created via API before this) that are ACTIVE but unpublished and
    // therefore invisible to the storefront. Idempotent + best-effort.
    let publishedTo: string[] | undefined;
    let publishWarnings: string[] | undefined;
    if (b.status === "ACTIVE") {
      const pub = await publishProductToSalesChannels(b.id).catch((e) => ({ published: [], errors: [String(e)] }));
      publishedTo = pub.published;
      publishWarnings = pub.errors;
    }
    revalidateStorefront();
    return NextResponse.json({ ok: true, publishedTo, publishWarnings });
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
    revalidateStorefront();
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 502 });
  }
}
