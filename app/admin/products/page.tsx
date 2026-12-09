import Link from "next/link";
import { listProducts } from "@/lib/shopify/adminProducts";
import { categoryOf, isMedical } from "@/lib/shopify/taxonomy";
import { formatPrice } from "@/lib/format";
import Pager from "@/components/admin/Pager";
import { requireStaff } from "@/lib/requireStaff";

export const dynamic = "force-dynamic";
const PAGE_SIZE = 20;

export default async function ProductsPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  await requireStaff();
  const { q: rawQ, page: rawPage } = await searchParams;
  const q = rawQ?.trim();
  const page = Math.max(1, Number(rawPage) || 1);
  let all: Awaited<ReturnType<typeof listProducts>> = [];
  let error: string | null = null;
  try {
    all = await listProducts(q);
  } catch (e) {
    error = String(e);
  }
  const totalPages = Math.max(1, Math.ceil(all.length / PAGE_SIZE));
  const products = all.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div className="adm-page">
      <header className="adm-head">
        <h1>Products</h1>
        <p>{q ? `${all.length} result${all.length === 1 ? "" : "s"} for "${q}"` : `${all.length} products`} · edits sync to the storefront.</p>
      </header>

      <div className="adm-prod-top">
        <form className="adm-search" action="/admin/products">
          <input name="q" defaultValue={q} placeholder="Search products…" />
          <button className="adm-btn" type="submit">Search</button>
          {q ? <Link className="adm-btn ghost" href="/admin/products">Clear</Link> : null}
        </form>
        <Link className="adm-btn" href="/admin/products/new">+ New product</Link>
      </div>

      <div className="adm-card">
        {error ? (
          <p className="adm-empty">Couldn&apos;t load products: {error}</p>
        ) : products.length === 0 ? (
          <p className="adm-empty">No products found.</p>
        ) : (
          <table className="adm-table">
            <thead><tr><th></th><th>Product</th><th>Status</th><th>Type</th><th>Category</th><th>Stock</th><th>From</th><th></th></tr></thead>
            <tbody>
              {products.map((p) => {
                const med = isMedical(p.tags);
                const cat = categoryOf(p.productType, p.tags);
                return (
                <tr key={p.id}>
                  <td>{p.image ? <img src={p.image} alt="" className="adm-thumb" /> : <span className="adm-thumb ph" />}</td>
                  <td><Link href={`/admin/products/${p.id}`} className="adm-link">{p.title}</Link></td>
                  <td><span className={`adm-pill ${p.status === "ACTIVE" ? "" : "prio-attention"}`}>{p.status.toLowerCase()}</span></td>
                  <td><span className={`adm-pill ${med ? "pill-medical" : "pill-fashion"}`}>{med ? "Medical" : "Fashion"}</span></td>
                  <td>{cat?.label ?? (p.productType || "—")}</td>
                  <td>{p.totalInventory ?? "—"}</td>
                  <td>{formatPrice(p.minPrice, p.currency)}</td>
                  <td><Link href={`/admin/products/${p.id}`} className="adm-link">Edit</Link></td>
                </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
      <Pager path="/admin/products" params={{ q }} page={page} totalPages={totalPages} />
    </div>
  );
}
