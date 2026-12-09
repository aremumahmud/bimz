/** Plain text for names and short fields: drops any HTML tags people typed. */
export const stripTags = (v: unknown): string =>
  String(v ?? "").replace(/<[^>]*>?/g, "").replace(/\s+/g, " ").trim();
