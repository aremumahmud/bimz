/* Title Case for hero headings: "Shop all collections." → "Shop All Collections."
   Small joining words stay lowercase mid-title ("Rent a Wig.", "Find Your Fit."),
   but are capitalised at the start, the end, and after a full stop.
   Words that already contain capitals or digits ("Bimz", "1B", "FAQ") are left as they are. */

const MINOR = new Set(["a", "an", "the", "and", "but", "or", "nor", "for", "so", "yet", "of", "to", "in", "on", "at", "by", "as", "via", "vs", "per", "with"]);

export function titleCase(text: string): string {
  const parts = text.split(/(\s+)/);
  const words = parts.map((p, i) => ({ p, i })).filter(({ p }) => p.trim());
  const lastIdx = words.length ? words[words.length - 1].i : -1;
  let startOfSentence = true;
  return parts
    .map((p, i) => {
      if (!p.trim()) return p;
      const m = p.match(/^([^A-Za-z]*)([A-Za-z][A-Za-z'’]*)(.*)$/);
      if (!m) return p;
      const [, pre, word, post] = m;
      const keep = /[A-Z0-9]/.test(word.slice(1)) || /[A-Z]/.test(word[0]) && word.length > 1 && word === word.toUpperCase();
      const lower = word.toLowerCase();
      const isMinor = MINOR.has(lower) && !startOfSentence && i !== lastIdx;
      const out = keep ? word : isMinor ? lower : word[0].toUpperCase() + word.slice(1);
      startOfSentence = /[.!?:—]\s*$/.test(post) || /[.!?:]$/.test(p);
      return pre + out + post;
    })
    .join("");
}
