import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/* Private tracking links for shipments: /track/<shipmentId>.<signature>.
   The signature is an HMAC of the shipment id, so links can't be guessed or
   forged, and nothing extra needs storing. */

const secret = () => process.env.TRACKING_SECRET || process.env.CRON_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const sign = (id: string) => createHmac("sha256", secret()).update(`ship:${id}`).digest("base64url").slice(0, 32);

export function trackingCode(shipmentId: string): string {
  return `${shipmentId}.${sign(shipmentId)}`;
}

export function verifyTrackingCode(code: string): string | null {
  const [id, sig] = (code || "").split(".");
  if (!id || !sig || !secret()) return null;
  const want = Buffer.from(sign(id));
  const got = Buffer.from(sig);
  return want.length === got.length && timingSafeEqual(want, got) ? id : null;
}

export const trackingUrl = (base: string, shipmentId: string) => `${base}/track/${trackingCode(shipmentId)}`;

/** The carrier's own tracking page, when we recognise the carrier. */
export function carrierTrackingUrl(carrier?: string | null, tracking?: string | null): { label: string; url: string } | null {
  if (!tracking) return null;
  const t = encodeURIComponent(tracking.trim());
  const c = (carrier || "").toLowerCase();
  if (/ups/.test(c)) return { label: "UPS", url: `https://www.ups.com/track?tracknum=${t}` };
  if (/usps|postal service/.test(c)) return { label: "USPS", url: `https://tools.usps.com/go/TrackConfirmAction?tLabels=${t}` };
  if (/fedex/.test(c)) return { label: "FedEx", url: `https://www.fedex.com/fedextrack/?trknbr=${t}` };
  if (/dhl/.test(c)) return { label: "DHL", url: `https://www.dhl.com/global-en/home/tracking/tracking-express.html?tracking-id=${t}` };
  if (/canada post|postes canada/.test(c)) return { label: "Canada Post", url: `https://www.canadapost-postescanada.ca/track-reperage/en#/search?searchFor=${t}` };
  return null;
}
