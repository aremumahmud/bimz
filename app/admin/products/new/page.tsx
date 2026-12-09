import Link from "next/link";
import NewProductForm from "@/components/admin/NewProductForm";
import { requireStaff } from "@/lib/requireStaff";

export const dynamic = "force-dynamic";

export default async function NewProductPage() {
  await requireStaff();
  return (
    <div className="adm-page">
      <div className="adm-tabs"><Link href="/admin/products">← Products</Link></div>
      <header className="adm-head">
        <h1>New product</h1>
        <p>Creates the product in Shopify. It starts as a draft unless you set it active.</p>
      </header>
      <NewProductForm />
    </div>
  );
}
