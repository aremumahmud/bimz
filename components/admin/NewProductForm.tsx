"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import RichText from "./RichText";
import ProductPreview from "./ProductPreview";
import { WIG_CATEGORIES } from "@/lib/shopify/taxonomy";

export default function NewProductForm() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);

  // Controlled for the live preview.
  const [title, setTitle] = useState("");
  const [price, setPrice] = useState("");
  const [status, setStatus] = useState("DRAFT");
  const [descriptionHtml, setDescriptionHtml] = useState("");

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await fetch("/api/admin/products/create", { method: "POST", body: new FormData(e.currentTarget) });
    const data = await res.json();
    if (res.ok && data.id) {
      router.push(`/admin/products/${data.id}`);
    } else {
      setBusy(false);
      setError(data.error || "Failed to create product");
    }
  };

  return (
    <div className="adm-editor-2col">
      <form className="adm-editor-main adm-card" onSubmit={submit}>
        <div className="adm-form">
          <label>Title<input name="title" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Helena 16&quot; Body Wave" /></label>
          <label>Description<RichText name="descriptionHtml" value={descriptionHtml} onChange={setDescriptionHtml} /></label>
          <label>Price<input name="price" type="number" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="0.00" /></label>
          <label>Status
            <select name="status" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="DRAFT">Draft</option>
              <option value="ACTIVE">Active</option>
            </select>
          </label>
          <label>Category
            <select name="category" defaultValue="">
              <option value="">— Choose a category —</option>
              {WIG_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
            </select>
          </label>
          <label>Type
            <select name="wigType" defaultValue="fashion">
              <option value="fashion">Fashion</option>
              <option value="medical">Medical / hair-loss</option>
            </select>
            <small className="adm-field-hint">Medical adds the product to the Medical &amp; Hair-Loss collection on the storefront.</small>
          </label>
          <label>Extra tags (optional, comma-separated)<input name="tags" placeholder="e.g. body wave, lace front" /></label>
          <label>Image
            <input name="image" type="file" accept="image/*" onChange={(e) => {
              const f = e.target.files?.[0];
              setPreview(f ? URL.createObjectURL(f) : null);
            }} />
          </label>
        </div>
        {error ? <p className="authx-error">{error}</p> : null}
        <div className="adm-actions">
          <button className="adm-btn" type="submit" disabled={busy}>{busy ? "Creating…" : "Create product"}</button>
        </div>
      </form>

      <aside className="adm-editor-side">
        <ProductPreview title={title} price={price ? Number(price) : null} image={preview} descriptionHtml={descriptionHtml} status={status} />
      </aside>
    </div>
  );
}
