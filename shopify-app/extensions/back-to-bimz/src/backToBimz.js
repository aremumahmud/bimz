// Shared logic for the Thank you and Order status blocks.

/** Bimz's own sites only (live, www, and the workers.dev previews such as staging). */
const ALLOWED = /^https:\/\/((www\.)?bimzhair\.com|[a-z0-9-]+\.aremumahmud2003\.workers\.dev)$/;

function origin(url) {
  try {
    const u = new URL(String(url || "").trim());
    return ALLOWED.test(u.origin) ? u.origin : null;
  } catch {
    return null;
  }
}

/** Where the button should go: the site that made the cart, else the setting, else bimzhair.com. */
export function returnUrl(attributes, settings) {
  const tagged = (attributes || []).find((a) => a && a.key === "_bimz_return");
  const base = origin(tagged && tagged.value) || origin(settings && settings.default_url) || "https://bimzhair.com";
  // ?checkout=done tells the site to empty the bag it sent to checkout.
  return `${base}/?checkout=done`;
}

export function label(settings) {
  const t = settings && typeof settings.label === "string" ? settings.label.trim() : "";
  return t || "Back to Bimz Hair";
}
