import type { CatalogProduct } from "@/lib/catalog";

/* ============================================================================
   Shop search + filter engine (pure, framework-free).

   Shopify's structured colour/texture metafields are empty for most pieces, so
   the useful facts live in product titles ("Ruby Waves 22 Inches 6x6 Closure
   400grams Brown with Gold highlights"), tags (short/mid/long/extra long/
   toppers/accessories), product type and variant options (Cap Size, Type).
   `deriveAttrs` parses all of it into normalised facets once per product; the
   search then combines a forgiving free-text query (synonyms, prefixes, typos,
   inch sizes, "under $1500") with multi-select facets and live facet counts.
   ============================================================================ */

export type FacetKey = "kind" | "length" | "texture" | "style" | "colour" | "lace" | "cap" | "base" | "price";

export type FacetDef = { key: FacetKey; label: string; options: string[] };

export const FACETS: FacetDef[] = [
  { key: "kind", label: "Type", options: ["Wigs", "Toppers", "Accessories"] },
  { key: "length", label: "Length", options: ["Short", "Mid", "Long", "Extra long"] },
  { key: "texture", label: "Texture", options: ["Straight", "Wavy", "Curly"] },
  { key: "style", label: "Style", options: ["Bob", "Fringe"] },
  { key: "colour", label: "Colour", options: ["Black", "Brown", "Auburn & red", "Blonde", "Grey", "Highlights", "Fashion colour"] },
  { key: "lace", label: "Lace & base", options: ["Closure", "Frontal", "Full lace", "Swiss lace", "Silk base", "Tape-in", "Machine weft"] },
  { key: "cap", label: "Cap size", options: ["X-Small", "Small", "Medium", "Large"] },
  // Toppers: the size of the base (coverage area), read from the title.
  { key: "base", label: "Base size", options: ["Small", "Medium", "Large"] },
  { key: "price", label: "Price", options: ["Under $500", "$500–$1,000", "$1,000–$2,000", "$2,000+", "By consultation"] },
];

export const SORTS = [
  { key: "featured", label: "Featured" },
  { key: "relevance", label: "Best match" },
  { key: "price-asc", label: "Price: low to high" },
  { key: "price-desc", label: "Price: high to low" },
  { key: "length-asc", label: "Length: short to long" },
  { key: "length-desc", label: "Length: long to short" },
  { key: "name", label: "Name A–Z" },
] as const;
export type SortKey = (typeof SORTS)[number]["key"];

export type Attrs = {
  kind: string;
  inches?: number;
  length: string[];
  texture: string[];
  style: string[];
  colour: string[];
  lace: string[];
  cap: string[];
  base: string[];
  price: string[];
  inStock: boolean;
  nameTokens: string[];
  /** name + tags + product type + metafields: the curated, high-precision text */
  primaryTokens: string[];
  /** everything incl. description + variant options: the low-precision fallback */
  tokens: string[];
};

/* ---------------- text normalisation ---------------- */

/** Lower-case, strip accents, unify inch/gram/lace notations, drop punctuation. */
export function norm(input: string): string {
  return input
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/(\d+)\s*(?:inches|inch|ins)\b/g, "$1in ")
    .replace(/(\d+)\s*(?:″|"|”|“|'')/g, "$1in ")
    .replace(/(\d+)\s+in\b/g, "$1in ")
    .replace(/(\d+)\s*(?:grams|gram|gr|g)\b/g, "$1g ")
    .replace(/(\d)\s*[x×]\s*(\d)/g, "$1x$2")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const tokenize = (s: string) => (s ? s.split(" ").filter(Boolean) : []);
const has = (text: string, re: RegExp) => re.test(text);

/* ---------------- attribute derivation ---------------- */

function deriveKind(p: CatalogProduct, name: string): string {
  const tags = (p.tags ?? []).map((t) => t.toLowerCase());
  const type = (p.productType ?? "").toLowerCase();
  if (tags.includes("accessories") || type.startsWith("accessor") || p.length === "Accessories") return "Accessories";
  if (tags.includes("toppers") || type.startsWith("topper") || p.length === "Toppers" || /\btoppers?\b/.test(name)) return "Toppers";
  return "Wigs";
}

function deriveInches(name: string, desc: string): number | undefined {
  for (const text of [name, desc]) {
    const m = text.match(/\b(\d{1,2})in\b/);
    if (m) {
      const n = Number(m[1]);
      if (n >= 4 && n <= 40) return n;
    }
  }
  return undefined;
}

function bucketForInches(n: number): string {
  if (n <= 12) return "Short";
  if (n <= 16) return "Mid";
  if (n <= 24) return "Long";
  return "Extra long";
}

function deriveLengths(p: CatalogProduct, kind: string, inches?: number): string[] {
  if (kind === "Accessories") return [];
  const tags = (p.tags ?? []).map((t) => t.toLowerCase());
  const out = new Set<string>();
  // Store tags are the owner's own taxonomy — trust them first.
  if (tags.includes("extra long")) out.add("Extra long");
  if (tags.includes("long")) out.add("Long");
  if (tags.includes("mid")) out.add("Mid");
  if (tags.includes("short")) out.add("Short");
  if (p.length && ["Short", "Mid", "Long", "Extra long"].includes(p.length)) out.add(p.length);
  if (out.size === 0 && inches != null) out.add(bucketForInches(inches));
  return [...out];
}

function deriveTexture(text: string): string[] {
  const out: string[] = [];
  if (has(text, /\b(straight|silky|sleek|yaki)\b/)) out.push("Straight");
  if (has(text, /\b(waves?|wavy|body wave|loose wave)/)) out.push("Wavy");
  if (has(text, /\b(curly|curls?|coily|coils?|kinky|bounce|bouncy)\b/)) out.push("Curly");
  return out;
}

function deriveStyle(text: string): string[] {
  const out: string[] = [];
  if (has(text, /\bbob\b/)) out.push("Bob");
  if (has(text, /\b(fringe|bangs?)\b/)) out.push("Fringe");
  return out;
}

const COLOUR_RULES: [string, RegExp][] = [
  ["Black", /\b(black|jet|1b|off black|raven)\b/],
  ["Brown", /\b(brown|brunette|chestnut|chocolate|espresso|mocha|caramel|colou?r 2|cola)\b/],
  ["Auburn & red", /\b(auburn|red|copper|ginger|burgundy|wine|cherry|mahogany)\b/],
  ["Blonde", /\b(blond\w*|honey|gold|golden|platinum|champagne|sandy)\b/],
  ["Grey", /\b(grey|gray|silver|salt and pepper|white)\b/],
  ["Fashion colour", /\b(purple|pink|blue|green|lilac|lavender|violet|teal)\b/],
];

/** Colour families. Highlight clauses ("with gold highlights", "and ash brown
 *  highlights", "with dark brown roots") describe accents, not the base colour,
 *  so they're removed before the base colour is read and flagged as Highlights. */
function deriveColour(text: string): string[] {
  const out = new Set<string>();
  // Strip "with/and … highlights" clauses so only the base colour is left:
  // "dark brown with gold highlights" → "dark brown".
  const accent = /\b(?:with|and)\s+(?:[a-z]+\s+){0,3}?(?:highlights?|balayage|ombre|roots?|rooted|lowlights?)\b/g;
  const isAccented = /\b(highlights?|balayage|ombre|roots?|rooted|lowlights?|two tone)\b/.test(text);
  const base = text.replace(accent, " ");
  for (const [label, re] of COLOUR_RULES) if (re.test(base)) out.add(label);
  // "Ash Brown and Gold" — two colour families joined is a blended/highlighted piece.
  const families = [...out].filter((c) => c !== "Fashion colour");
  if (isAccented || (families.length >= 2 && /\band\b/.test(base))) out.add("Highlights");
  return [...out];
}

function deriveLace(text: string, kind: string): string[] {
  const out: string[] = [];
  // On toppers "6x8" is the base size, not a lace closure — only wigs read sizes.
  const sizes = kind === "Wigs";
  if (has(text, /\b(frontal|lace front)\b/) || (sizes && has(text, /\b13x[4-6]\b/))) out.push("Frontal");
  if (has(text, /\bclosure\b/) || (sizes && has(text, /\b[1-7]x[1-8]\b/))) out.push("Closure");
  if (has(text, /\bfull lace\b/)) out.push("Full lace");
  if (has(text, /\bswiss\b/)) out.push("Swiss lace");
  if (has(text, /\bsilk base\b/)) out.push("Silk base");
  if (has(text, /\btape in\b/)) out.push("Tape-in");
  if (has(text, /\bmachine weft\b/)) out.push("Machine weft");
  return [...new Set(out)];
}

function deriveCaps(p: CatalogProduct): string[] {
  const out = new Set<string>();
  for (const o of p.options ?? []) {
    if (!/cap/i.test(o.name)) continue;
    for (const v of o.values) {
      const t = norm(v);
      if (/\b(x small|xsmall|xs|extra small|petite)\b/.test(t)) out.add("X-Small");
      else if (/\b(small|s)\b/.test(t)) out.add("Small");
      else if (/\b(medium|average|m)\b/.test(t)) out.add("Medium");
      else if (/\b(large|l|x large|xl)\b/.test(t)) out.add("Large");
    }
  }
  return FACETS.find((f) => f.key === "cap")!.options.filter((o) => out.has(o));
}

/** Topper base size ("16 Inches Small Topper", "Swiss Lace … - Medium"). */
function deriveBase(kind: string, name: string): string[] {
  if (kind !== "Toppers") return [];
  const m = name.match(/\b(small|medium|large)\b/);
  return m ? [m[1][0].toUpperCase() + m[1].slice(1)] : [];
}

function derivePrice(p: CatalogProduct): string[] {
  const v = p.price;
  if (v == null || !Number.isFinite(v)) return ["By consultation"];
  if (v < 500) return ["Under $500"];
  if (v < 1000) return ["$500–$1,000"];
  if (v < 2000) return ["$1,000–$2,000"];
  return ["$2,000+"];
}

export function deriveAttrs(p: CatalogProduct): Attrs {
  const name = norm(p.name);
  const desc = norm(p.description ?? "");
  const extra = norm([p.meta, p.colour, p.texture, p.length, ...(p.tags ?? []), p.productType].filter(Boolean).join(" "));
  const optionText = norm((p.options ?? []).flatMap((o) => [o.name, ...o.values]).join(" "));
  // Name + structured fields decide attributes; the description is only a
  // fallback (it often mentions other styles: "can be curled or straightened").
  const primary = `${name} ${extra}`;
  const kind = deriveKind(p, name);
  const inches = deriveInches(name, desc);
  const texture = deriveTexture(primary);
  // Description fallback only when it names exactly one texture (descriptions
  // often say "wear it straight or wavy"). Colour never falls back to the
  // description: unknown is better than wrong.
  const descTexture = texture.length ? [] : deriveTexture(desc);
  return {
    kind,
    inches,
    length: deriveLengths(p, kind, inches),
    texture: texture.length ? texture : descTexture.length === 1 ? descTexture : [],
    style: deriveStyle(primary),
    colour: deriveColour(primary),
    lace: deriveLace(`${primary} ${optionText}`, kind),
    cap: deriveCaps(p),
    base: deriveBase(kind, name),
    price: derivePrice(p),
    inStock: p.availableForSale !== false,
    nameTokens: tokenize(name),
    primaryTokens: [...new Set(tokenize(primary))],
    tokens: [...new Set(tokenize(`${name} ${extra} ${optionText} ${desc} ${p.category}`))],
  };
}

export function facetValues(a: Attrs, key: FacetKey): string[] {
  return key === "kind" ? [a.kind] : a[key];
}

/* ---------------- free-text query ---------------- */

const STOPWORDS = new Set([
  "a", "an", "the", "and", "or", "with", "for", "of", "in", "on", "to", "my", "me", "i", "im",
  "want", "need", "looking", "show", "find", "some", "any", "please", "that", "is", "like",
  "wig", "wigs", "hair", "piece", "pieces", "human", "inch", "inches", "colour", "color",
]);

/** Words that mean a facet value, so "red" finds auburn pieces even when the
 *  title says "Dark Auburn", "bouncy" finds curls, "topper" finds toppers… */
const TERM_ATTR: Record<string, [FacetKey | "category", string][]> = {
  // type / category
  topper: [["kind", "Toppers"]], toppers: [["kind", "Toppers"]],
  accessory: [["kind", "Accessories"]], accessories: [["kind", "Accessories"]],
  medical: [["category", "medical"]], alopecia: [["category", "medical"]], chemo: [["category", "medical"]],
  fashion: [["category", "fashion"]],
  // length
  short: [["length", "Short"]], mid: [["length", "Mid"]], medium: [["length", "Mid"], ["cap", "Medium"]],
  shoulder: [["length", "Mid"]], long: [["length", "Long"], ["length", "Extra long"]], extra: [["length", "Extra long"]],
  // texture / style
  straight: [["texture", "Straight"]], silky: [["texture", "Straight"]], sleek: [["texture", "Straight"]],
  wavy: [["texture", "Wavy"]], wave: [["texture", "Wavy"]], waves: [["texture", "Wavy"]],
  curly: [["texture", "Curly"]], curl: [["texture", "Curly"]], curls: [["texture", "Curly"]], coily: [["texture", "Curly"]],
  bouncy: [["texture", "Curly"]], bounce: [["texture", "Curly"]], kinky: [["texture", "Curly"]],
  bob: [["style", "Bob"]], fringe: [["style", "Fringe"]], bangs: [["style", "Fringe"]], bang: [["style", "Fringe"]],
  // colour
  black: [["colour", "Black"]], jet: [["colour", "Black"]],
  brown: [["colour", "Brown"]], brunette: [["colour", "Brown"]], chestnut: [["colour", "Brown"]], chocolate: [["colour", "Brown"]],
  auburn: [["colour", "Auburn & red"]], red: [["colour", "Auburn & red"]], ginger: [["colour", "Auburn & red"]],
  copper: [["colour", "Auburn & red"]], burgundy: [["colour", "Auburn & red"]],
  blonde: [["colour", "Blonde"]], blond: [["colour", "Blonde"]], honey: [["colour", "Blonde"]], golden: [["colour", "Blonde"]],
  platinum: [["colour", "Blonde"]],
  grey: [["colour", "Grey"]], gray: [["colour", "Grey"]], silver: [["colour", "Grey"]], salt: [["colour", "Grey"]],
  highlights: [["colour", "Highlights"]], highlight: [["colour", "Highlights"]], highlighted: [["colour", "Highlights"]],
  balayage: [["colour", "Highlights"]], ombre: [["colour", "Highlights"]],
  purple: [["colour", "Fashion colour"]], pink: [["colour", "Fashion colour"]],
  // lace / base
  closure: [["lace", "Closure"]], frontal: [["lace", "Frontal"]], front: [["lace", "Frontal"]],
  swiss: [["lace", "Swiss lace"]], tape: [["lace", "Tape-in"]],
  // cap
  petite: [["cap", "X-Small"]], small: [["cap", "Small"], ["cap", "X-Small"]], large: [["cap", "Large"]],
};
const TERM_KEYS = Object.keys(TERM_ATTR);

export type ParsedQuery = {
  terms: string[];
  inches?: [number, number];
  minPrice?: number;
  maxPrice?: number;
};

const money = (s: string) => {
  const k = /k$/i.test(s);
  const n = Number(s.replace(/[^0-9.]/g, ""));
  return Number.isFinite(n) ? (k ? n * 1000 : n) : undefined;
};

export function parseQuery(raw: string): ParsedQuery {
  let s = (raw ?? "").toLowerCase();
  const out: ParsedQuery = { terms: [] };

  // price phrases — read before normalisation strips "$" and "<"
  const under = s.match(/(?:under|below|less than|max|up to|<=?)\s*\$?\s*([\d,.]+k?)/);
  if (under) { out.maxPrice = money(under[1]); s = s.replace(under[0], " "); }
  const over = s.match(/(?:over|above|more than|min|from|>=?)\s*\$?\s*([\d,.]+k?)/);
  if (over) { out.minPrice = money(over[1]); s = s.replace(over[0], " "); }
  const between = s.match(/\$\s*([\d,.]+k?)\s*(?:-|to)\s*\$?\s*([\d,.]+k?)/);
  if (between) { out.minPrice = money(between[1]); out.maxPrice = money(between[2]); s = s.replace(between[0], " "); }

  let n = norm(s);
  // inch ranges: "18-22in", "18 to 22 inches"
  const range = n.match(/\b(\d{1,2})(?:in)?\s+(?:to\s+)?(\d{1,2})in\b/);
  if (range) {
    const a = Number(range[1]), b = Number(range[2]);
    out.inches = [Math.min(a, b), Math.max(a, b)];
    n = n.replace(range[0], " ");
  } else {
    const one = n.match(/\b(\d{1,2})in\b/);
    if (one) { out.inches = [Number(one[1]), Number(one[1])]; n = n.replace(one[0], " "); }
  }

  for (const t of tokenize(n)) {
    if (STOPWORDS.has(t)) continue;
    // A bare 1–2 digit number is almost always a length: "22" → 22in.
    if (!out.inches && /^\d{1,2}$/.test(t) && Number(t) >= 6 && Number(t) <= 40) {
      out.inches = [Number(t), Number(t)];
      continue;
    }
    out.terms.push(t);
  }
  return out;
}

/** Optimal-string-alignment distance, capped — enough for typo tolerance. */
export function editDistance(a: string, b: string, cap = 3): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > cap) return cap + 1;
  const prev2 = new Array(b.length + 1).fill(0);
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
      cur[j] = v;
      if (v < rowMin) rowMin = v;
    }
    for (let j = 0; j <= b.length; j++) prev2[j] = prev[j];
    prev = cur;
    if (rowMin > cap) return cap + 1;
  }
  return prev[b.length];
}

const typoBudget = (t: string) => (t.length >= 8 ? 2 : t.length >= 4 ? 1 : 0);

/** Map a (possibly misspelt) query word to a known facet word: "blnde" → "blonde". */
function resolveTerm(t: string): string | undefined {
  if (TERM_ATTR[t]) return t;
  const budget = typoBudget(t);
  if (!budget || /\d/.test(t)) return undefined;
  let best: string | undefined, bestD = budget + 1;
  for (const k of TERM_KEYS) {
    const d = editDistance(t, k, budget);
    if (d < bestD) { best = k; bestD = d; }
  }
  return best;
}

/** How well one query word matches a product.
 *  tier 2 = facet/attribute, name, tags or type (curated, high precision)
 *  tier 1 = only the description or variant options (fallback)
 *  tier 0 = no match */
export function termMatch(t: string, a: Attrs, p: CatalogProduct): { tier: 0 | 1 | 2; score: number } {
  const key = resolveTerm(t);
  if (key) {
    for (const [f, v] of TERM_ATTR[key]) {
      if (f === "category" ? p.category === v : facetValues(a, f as FacetKey).includes(v)) return { tier: 2, score: key === t ? 4 : 3 };
    }
  }
  if (a.nameTokens.includes(t)) return { tier: 2, score: 4 };
  if (a.primaryTokens.includes(t)) return { tier: 2, score: 3 };
  if (t.length >= 3) {
    if (a.nameTokens.some((w) => w.startsWith(t))) return { tier: 2, score: 3 };
    if (a.primaryTokens.some((w) => w.startsWith(t))) return { tier: 2, score: 2 };
  }
  const budget = typoBudget(t);
  const fuzzy = (w: string) => w.length >= 4 && editDistance(t, w, budget) <= budget;
  if (budget && !/\d/.test(t) && a.primaryTokens.some(fuzzy)) return { tier: 2, score: 2 };
  if (a.tokens.includes(t)) return { tier: 1, score: 1.5 };
  if (t.length >= 3 && a.tokens.some((w) => w.startsWith(t))) return { tier: 1, score: 1 };
  if (budget && !/\d/.test(t) && a.tokens.some(fuzzy)) return { tier: 1, score: 0.5 };
  return { tier: 0, score: 0 };
}

/** null = product doesn't satisfy the query; otherwise a relevance score.
 *  `strict[t]` = some product matches word t at tier 2, so tier-1-only
 *  (description) matches are ignored for it — "grey" means grey pieces, not
 *  toppers whose description mentions grey coverage. */
export function queryScore(q: ParsedQuery, a: Attrs, p: CatalogProduct, strict: Record<string, boolean> = {}): number | null {
  if (q.inches) {
    if (a.inches == null) return null;
    // ±1in tolerance on single sizes: "22 inch" also surfaces 21–23″.
    const [lo, hi] = q.inches[0] === q.inches[1] ? [q.inches[0] - 1, q.inches[1] + 1] : q.inches;
    if (a.inches < lo || a.inches > hi) return null;
  }
  if (q.maxPrice != null && (p.price == null || p.price > q.maxPrice)) return null;
  if (q.minPrice != null && (p.price == null || p.price < q.minPrice)) return null;
  let score = q.inches && a.inches === q.inches[0] ? 2 : 0;
  for (const t of q.terms) {
    const m = termMatch(t, a, p);
    if (m.tier === 0 || (strict[t] && m.tier < 2)) return null; // every word must match
    score += m.score;
  }
  return score;
}

/* ---------------- search ---------------- */

export type SearchState = {
  q: string;
  facets: Partial<Record<FacetKey, string[]>>;
  inStock: boolean;
  sort: SortKey;
};

export const EMPTY_STATE: SearchState = { q: "", facets: {}, inStock: false, sort: "featured" };

export type Indexed = { p: CatalogProduct; a: Attrs; order: number };

export function buildIndex(products: CatalogProduct[]): Indexed[] {
  return products.map((p, order) => ({ p, a: deriveAttrs(p), order }));
}

export type SearchResult = {
  items: CatalogProduct[];
  total: number;
  /** counts[facet][option] = matches if that option were the only one picked in that facet */
  counts: Record<FacetKey, Record<string, number>>;
  /** options that exist anywhere in this catalogue (others are hidden) */
  available: Record<FacetKey, string[]>;
  parsed: ParsedQuery;
};

function matchesFacets(a: Attrs, facets: SearchState["facets"], skip?: FacetKey): boolean {
  for (const f of FACETS) {
    if (f.key === skip) continue;
    const picked = facets[f.key];
    if (!picked || picked.length === 0) continue;
    const vals = facetValues(a, f.key);
    if (!picked.some((v) => vals.includes(v))) return false; // OR within a facet
  }
  return true; // AND across facets
}

export function search(index: Indexed[], state: SearchState): SearchResult {
  const parsed = parseQuery(state.q);
  const hasQuery = parsed.terms.length > 0 || !!parsed.inches || parsed.minPrice != null || parsed.maxPrice != null;

  const strict: Record<string, boolean> = {};
  for (const t of parsed.terms) strict[t] = index.some((it) => termMatch(t, it.a, it.p).tier === 2);

  const scored = index
    .map((it) => ({ ...it, score: hasQuery ? queryScore(parsed, it.a, it.p, strict) : 0 }))
    .filter((it) => it.score !== null && (!state.inStock || it.a.inStock)) as (Indexed & { score: number })[];

  const counts = {} as SearchResult["counts"];
  const available = {} as SearchResult["available"];
  for (const f of FACETS) {
    counts[f.key] = {};
    const present = new Set(index.flatMap((it) => facetValues(it.a, f.key)));
    available[f.key] = f.options.filter((o) => present.has(o));
    const pool = scored.filter((it) => matchesFacets(it.a, state.facets, f.key));
    for (const o of available[f.key]) counts[f.key][o] = pool.filter((it) => facetValues(it.a, f.key).includes(o)).length;
  }

  const hits = scored.filter((it) => matchesFacets(it.a, state.facets));
  const sort: SortKey = state.sort === "featured" && hasQuery ? "relevance" : state.sort;
  const byOrder = (x: Indexed, y: Indexed) => x.order - y.order;
  const nullLast = (v: number | null | undefined, dir: 1 | -1) => (v == null || !Number.isFinite(v) ? Infinity : v * dir);
  hits.sort((x, y) => {
    switch (sort) {
      case "relevance": return y.score - x.score || byOrder(x, y);
      case "price-asc": return nullLast(x.p.price, 1) - nullLast(y.p.price, 1) || byOrder(x, y);
      case "price-desc": return nullLast(x.p.price, -1) - nullLast(y.p.price, -1) || byOrder(x, y);
      case "length-asc": return nullLast(x.a.inches, 1) - nullLast(y.a.inches, 1) || byOrder(x, y);
      case "length-desc": return nullLast(x.a.inches, -1) - nullLast(y.a.inches, -1) || byOrder(x, y);
      case "name": return x.p.name.localeCompare(y.p.name);
      default: return byOrder(x, y);
    }
  });

  return { items: hits.map((h) => h.p), total: index.length, counts, available, parsed };
}

/* ---------------- URL state ---------------- */

const PARAM: Record<FacetKey, string> = {
  kind: "type", length: "length", texture: "texture", style: "style",
  colour: "colour", lace: "lace", cap: "cap", base: "base", price: "price",
};

export function stateToParams(state: SearchState): URLSearchParams {
  const sp = new URLSearchParams();
  if (state.q.trim()) sp.set("q", state.q.trim());
  for (const f of FACETS) {
    const v = state.facets[f.key];
    if (v && v.length) sp.set(PARAM[f.key], v.join(","));
  }
  if (state.inStock) sp.set("stock", "1");
  if (state.sort !== "featured") sp.set("sort", state.sort);
  return sp;
}

export function paramsToState(sp: URLSearchParams): SearchState {
  const state: SearchState = { ...EMPTY_STATE, facets: {} };
  state.q = sp.get("q") ?? "";
  for (const f of FACETS) {
    const raw = sp.get(PARAM[f.key]);
    if (!raw) continue;
    const vals = raw.split(",").map((v) => f.options.find((o) => o.toLowerCase() === v.trim().toLowerCase())).filter(Boolean) as string[];
    if (vals.length) state.facets[f.key] = vals;
  }
  // Legacy deep links: /fashion?c=Toppers, ?c=Wavy, ?c=Lace front …
  const legacy = sp.get("c");
  if (legacy && legacy !== "All") {
    const f = FACETS.find((d) => d.options.some((o) => o.toLowerCase() === legacy.toLowerCase()));
    if (f) state.facets[f.key] = [f.options.find((o) => o.toLowerCase() === legacy.toLowerCase())!];
    else if (legacy.toLowerCase() === "lace front") state.facets.lace = ["Frontal"];
    else state.q = legacy;
  }
  state.inStock = sp.get("stock") === "1";
  const sort = sp.get("sort");
  if (sort && SORTS.some((s) => s.key === sort)) state.sort = sort as SortKey;
  return state;
}
