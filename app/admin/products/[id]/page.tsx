import Link from "next/link";
import { notFound } from "next/navigation";
import { getProductDetail } from "@/lib/shopify/adminProducts";
import { getStaffUser } from "@/lib/authz";
import ProductEditor from "@/components/admin/ProductEditor";
import { requireStaff } from "@/lib/requireStaff";

export const dynamic = "force-dynamic";

export default async function ProductEditPage({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff();
  const { id } = await params;
  const [product, staff] = await Promise.all([getProductDetail(id), getStaffUser()]);
  if (!product) notFound();

  return (
    <div className="adm-page">
      <div className="adm-tabs"><Link href="/admin/products">← Products</Link></div>
      <header className="adm-head">
        <h1>Edit product</h1>
        <p>Changes save to Shopify and appear on the storefront after cache refresh.</p>
      </header>
      <ProductEditor product={product} canDelete={staff?.role === "admin"} />
    </div>
  );
}
