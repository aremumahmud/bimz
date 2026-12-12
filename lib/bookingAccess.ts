import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

/* Private "change your time" links for consultations.
   Each booking gets a random token; only its SHA-256 hash is stored (in
   bookings.details.manageTokenHash), so the link can't be rebuilt from the
   database. The raw token only ever appears in the email sent to the client. */

export function makeManageToken(): { token: string; hash: string } {
  const token = randomBytes(24).toString("base64url");
  return { token, hash: hashManageToken(token) };
}

export function hashManageToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

/** Constant-time comparison of a presented token against a stored hash. */
export function manageTokenMatches(token: string | undefined | null, storedHash: unknown): boolean {
  if (!token || typeof storedHash !== "string" || storedHash.length !== 64) return false;
  const a = Buffer.from(hashManageToken(token), "hex");
  const b = Buffer.from(storedHash, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

/** /booking in change mode, carrying the private token. */
export function manageUrl(base: string, o: { bookingId: string; token: string; appointmentType?: string | null; when?: string | null; studio?: string | null }): string {
  const virtual = o.studio === "virtual" || /virtual|online|video/i.test(o.appointmentType || "");
  const q = new URLSearchParams({
    change: o.bookingId,
    token: o.token,
    // "virtual", the studio's id, or "studio" (= the main studio) for older bookings.
    type: virtual ? "virtual" : o.studio || "studio",
  });
  if (o.when) q.set("was", o.when);
  return `${base}/booking?${q.toString()}`;
}
