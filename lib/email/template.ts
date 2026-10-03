// Shared email HTML — safe to import on client (preview) and server (send),
// so the composer preview matches exactly what subscribers receive.

/** Minimal branded HTML wrapper for consistency across emails. */
export function emailShell(title: string, bodyHtml: string): string {
  return `<div style="font-family:Georgia,serif;max-width:560px;margin:auto;color:#2a2233">
    <div style="font-size:20px;font-weight:600;letter-spacing:.02em;padding:18px 0;border-bottom:1px solid #eee">Bimz Hair</div>
    <h1 style="font-size:22px;font-weight:500;margin:24px 0 12px">${title}</h1>
    <div style="font-size:15px;line-height:1.6;color:#4a4453">${bodyHtml}</div>
    <div style="margin-top:28px;padding-top:16px;border-top:1px solid #eee;font-size:12px;color:#9a93a3">
      Bimz Hair · 16458 Ryder Rock, Frisco, Texas 75033 · +1 (832) 359-9658</div>
  </div>`;
}

/** Full newsletter email (branded shell + unsubscribe footer). */
export function buildNewsletterHtml(subject: string, bodyHtml: string, unsubUrl = "#"): string {
  return (
    emailShell(subject, bodyHtml) +
    `<div style="max-width:560px;margin:8px auto 0;font:12px system-ui;color:#9a93a3;text-align:center">` +
    `You're receiving this as a Bimz Insider. <a href="${unsubUrl}" style="color:#7a55d6">Unsubscribe</a>.</div>`
  );
}
