"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import { Camera01Icon } from "@hugeicons/core-free-icons";
import { formatPrice } from "@/lib/format";

// A live "how it looks in the store" preview, mirroring the storefront product view.
export default function ProductPreview({
  title,
  price,
  currency = "CAD",
  image,
  descriptionHtml,
  status,
}: {
  title?: string;
  price?: number | null;
  currency?: string;
  image?: string | null;
  descriptionHtml?: string;
  status?: string;
}) {
  return (
    <div className="pvw">
      <div className="pvw-label">
        Live store preview {status && status !== "ACTIVE" ? <em>· {status.toLowerCase()} (hidden from store)</em> : null}
      </div>
      <div className="pvw-card">
        <div className="pvw-media">
          {image ? (
            <img src={image} alt="" />
          ) : (
            <span className="pvw-ph"><HugeiconsIcon icon={Camera01Icon} size={28} strokeWidth={1.3} /><em>No image</em></span>
          )}
        </div>
        <div className="pvw-body">
          <h3 className="pvw-title">{title || "Product title"}</h3>
          <div className="pvw-price">{price != null && !Number.isNaN(price) ? formatPrice(price, currency) : "Price —"}</div>
          <div
            className="pvw-desc"
            dangerouslySetInnerHTML={{ __html: descriptionHtml && descriptionHtml.trim() ? descriptionHtml : "<p class='pvw-muted'>Your description will appear here.</p>" }}
          />
        </div>
      </div>
    </div>
  );
}
