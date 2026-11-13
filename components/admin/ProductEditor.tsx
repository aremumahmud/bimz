"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import RichText from "./RichText";
import ProductPreview from "./ProductPreview";
import { WIG_CATEGORIES, MEDICAL_TAG, categoryOf, isMedical } from "@/lib/shopify/taxonomy";

const OWNED_TAGS = new Set<string>([...WIG_CATEGORIES.map((c) => c.tag), MEDICAL_TAG].map((t) => t.toLowerCase()));

type Product = {
  id: string;
  title: string;
  descriptionHtml: string;
  status: string;
  productType: string | null;
  tags: string[];
  images: string[];
  variants: { id: string; title: string; sku: string | null; price: string; inventoryQuantity: number | null }[];
};

export default function ProductEditor({ product, canDelete }: { product: Product; canDelete: boolean }) {
  const router = useRouter();
  const [title, setTitle] = useState(product.title);
  const [description, setDescription] = useState(product.descriptionHtml);
  const [status, setStatus] = useState(product.status);
  const [category, setCategory] = useState(categoryOf(product.productType, product.tags)?.value ?? "");
  const [medical, setMedical] = useState(isMedical(product.tags));
  // Only the tags we don't manage via the Category/Type controls (so the user can
  // still keep free-form tags like "body wave" without them being stripped).
  const [tags, setTags] = useState(product.tags.filter((t) => !OWNED_TAGS.has(t.trim().toLowerCase())).join(", "));
  const [prices, setPrices] = useState<Record<string, string>>(
    () => Object.fromEntries(product.variants.map((v) => [v.id, v.price])),
  );
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const save = async () => {
    setBusy(true);
    setMsg(null);
    const variantPrices = product.variants
      .filter((v) => prices[v.id] !== v.price)
      .map((v) => ({ id: v.id, price: prices[v.id] }));
    const res = await fetch("/api/admin/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: product.id,
        title,
        descriptionHtml: description,
        status,
        category: category || null,
        medical,
        tags: tags.split(",").map((t) => t.trim()).filter(Boolean),
        variantPrices,
      }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) { setMsg(data.error || "Failed"); return; }
    const pub = Array.isArray(data.publishedTo) && data.publishedTo.length
      ? ` · published to ${data.publishedTo.length} channel${data.publishedTo.length === 1 ? "" : "s"}`
      : "";
    setMsg(`Saved ✓${pub}`);
    router.refresh();
  };

  const del = async () => {
    if (!confirm(`Delete "${product.title}"? This removes it from Shopify and cannot be undone.`)) return;
    setBusy(true);
    const res = await fetch(`/api/admin/products?id=${product.id}`, { method: "DELETE" });
    const data = await res.json();
    if (res.ok) router.push("/admin/products");
    else {
      setBusy(false);
      setMsg(data.error || "Delete failed");
    }
  };

  const previewPrice = (() => {
    const nums = Object.values(prices).map(Number).filter((n) => !Number.isNaN(n));
    return nums.length ? Math.min(...nums) : null;
  })();

  return (
    <div className="adm-editor-2col">
      <div className="adm-editor-main">
      {product.images.length ? (
        <div className="adm-card">
          <h2>Images</h2>
          <div className="adm-prod-imgs">
            {product.images.map((src) => (
              <img key={src} src={src} alt="" />
            ))}
          </div>
          <p className="adm-note">Image management is done in Shopify.</p>
        </div>
      ) : null}

      <div className="adm-card">
        <h2>Details</h2>
        <div className="adm-form">
          <label>Title<input value={title} onChange={(e) => setTitle(e.target.value)} /></label>
          <label>Description<RichText value={description} onChange={setDescription} /></label>
          <label>Status
            <select value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="ACTIVE">Active</option>
              <option value="DRAFT">Draft</option>
              <option value="ARCHIVED">Archived</option>
            </select>
          </label>
          <label>Category
            <select value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="">— No category —</option>
              {WIG_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
            </select>
          </label>
          <label>Type
            <select value={medical ? "medical" : "fashion"} onChange={(e) => setMedical(e.target.value === "medical")}>
              <option value="fashion">Fashion</option>
              <option value="medical">Medical / hair-loss</option>
            </select>
            <small className="adm-field-hint">Medical adds/removes it from the Medical &amp; Hair-Loss collection on the storefront.</small>
          </label>
          <label>Extra tags (comma-separated)<input value={tags} onChange={(e) => setTags(e.target.value)} /></label>
        </div>
      </div>

      <div className="adm-card">
        <h2>Variants &amp; prices</h2>
        <table className="adm-table">
          <thead><tr><th>Variant</th><th>SKU</th><th>Stock</th><th>Price</th></tr></thead>
          <tbody>
            {product.variants.map((v) => (
              <tr key={v.id}>
                <td>{v.title}</td>
                <td>{v.sku || "—"}</td>
                <td>{v.inventoryQuantity ?? "—"}</td>
                <td>
                  <input
                    className="adm-price-in"
                    value={prices[v.id]}
                    onChange={(e) => setPrices((p) => ({ ...p, [v.id]: e.target.value }))}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="adm-card">
        <div className="adm-actions">
          <button className="adm-btn" onClick={save} disabled={busy}>{busy ? "Saving…" : "Save changes"}</button>
          {canDelete ? <button className="adm-btn ghost danger" onClick={del} disabled={busy}>Delete product</button> : null}
          {msg ? <span className="adm-saved">{msg}</span> : null}
        </div>
      </div>
      </div>

      <aside className="adm-editor-side">
        <ProductPreview title={title} price={previewPrice} image={product.images[0]} descriptionHtml={description} status={status} />
      </aside>
    </div>
  );
}
