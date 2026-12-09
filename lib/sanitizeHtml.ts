/** Minimal allow-list HTML sanitiser for showing AI-written product descriptions.
 *  Keeps simple formatting tags only; drops every attribute except safe link hrefs. */
const ALLOWED = new Set(["p", "br", "strong", "b", "em", "i", "u", "ul", "ol", "li", "h2", "h3", "h4", "span", "a"]);

export function sanitizeHtml(html: string): string {
  if (!html) return "";
  return html
    .replace(/<\s*(script|style|iframe|object|embed|svg|math|template|noscript)[\s\S]*?<\s*\/\s*\1\s*>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<\s*(\/?)\s*([a-z0-9]+)([^>]*)>/gi, (_m, close: string, tag: string, attrs: string) => {
      const t = tag.toLowerCase();
      if (!ALLOWED.has(t)) return "";
      if (close) return `</${t}>`;
      if (t === "a") {
        const href = /href\s*=\s*"([^"]*)"/i.exec(attrs)?.[1] ?? /href\s*=\s*'([^']*)'/i.exec(attrs)?.[1] ?? "";
        return /^(https?:|mailto:|\/)/i.test(href) && !/["'<>`]/.test(href) ? `<a href="${href}" rel="noopener noreferrer">` : "<a>";
      }
      return `<${t}>`;
    });
}
