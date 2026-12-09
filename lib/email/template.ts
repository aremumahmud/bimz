// Shared email HTML — safe to import on client (preview) and server (send),
// so the composer preview matches exactly what subscribers receive.

/** Minimal branded HTML wrapper for consistency across emails. */
const escTitle = (v: string) => v.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
/* Pre-escaped entities in titles (e.g. "&amp;") are kept. */
const safeTitle = (t: string) => escTitle(t.replace(/&(amp|lt|gt|quot|#39);/g, (m) => ({ "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'" })[m]!));

export function emailShell(rawTitle: string, bodyHtml: string): string {
  const title = safeTitle(rawTitle);
  return `<div style="background:#F3F1EC;padding:24px 12px">
  <div style="font-family:Helvetica,Arial,sans-serif;max-width:560px;margin:auto;background:#FBFAF7;border:1px solid #E3DDD3;border-radius:18px;overflow:hidden;color:#1B0E17">
    <div style="background:#2d1621;padding:18px 28px;font-size:18px;font-weight:bold;letter-spacing:.04em;color:#F3E4E8">Bimz Hair</div>
    <div style="padding:8px 28px 28px">
      <h1 style="font-size:22px;font-weight:bold;line-height:1.3;margin:24px 0 12px;color:#1B0E17">${title}</h1>
      <div style="font-size:15px;line-height:1.65;color:#463C40">${bodyHtml}</div>
    </div>
    <div style="padding:16px 28px;border-top:1px solid #E3DDD3;font-size:12px;line-height:1.5;color:#7A7066">
      Bimz Hair · 16458 Ryder Rock, Frisco, Texas 75033 · +1 (832) 359-9658</div>
  </div></div>`;
}

/** Full newsletter email (branded shell + unsubscribe footer). */
export function buildNewsletterHtml(subject: string, bodyHtml: string, unsubUrl = "#"): string {
  return (
    emailShell(subject, bodyHtml) +
    `<div style="max-width:560px;margin:8px auto 0;font:12px system-ui;color:#9a93a3;text-align:center">` +
    `You're receiving this as a Bimz Insider. <a href="${unsubUrl}" style="color:#4A1F30">Unsubscribe</a>.</div>`
  );
}
