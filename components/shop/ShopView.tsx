"use client";

import Link from "next/link";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Search01Icon,
  Cancel01Icon,
  FilterHorizontalIcon,
  ArrowDown01Icon,
  ArrowRight02Icon,
} from "@hugeicons/core-free-icons";
import type { CatalogProduct } from "@/lib/catalog";
import {
  FACETS,
  SORTS,
  EMPTY_STATE,
  buildIndex,
  search,
  stateToParams,
  paramsToState,
  type FacetKey,
  type SearchState,
  type SortKey,
} from "@/lib/shopSearch";
import ShopCard from "./ShopCard";

/* The shop grid from the canvas "Shop" frame, driven by lib/shopSearch.
   Server-rendered with every product (fast first paint, crawlable); on the
   client the URL is the source of truth (?q=&length=&texture=…), so filtered
   views are shareable, survive reloads, and same-page nav links such as
   "Toppers" (/fashion?type=Toppers) re-filter without a page load. */

type Props = {
  products: CatalogProduct[];
  category: "medical" | "fashion";
  anchor: string;
};

const QUICK: Record<Props["category"], FacetKey[]> = {
  fashion: ["kind", "length"],
  medical: ["length", "texture"],
};

/** Reads the URL inside a Suspense boundary (required for static pages) and
 *  reports every change — including client-side navigations to the same page. */
function UrlSync({ onUrl }: { onUrl: (qs: string) => void }) {
  const sp = useSearchParams();
  const qs = sp.toString();
  useEffect(() => onUrl(qs), [qs, onUrl]);
  return null;
}

export default function ShopView({ products, category, anchor }: Props) {
  const index = useMemo(() => buildIndex(products), [products]);
  const attrsBySlug = useMemo(() => new Map(index.map((it) => [it.p.slug, it.a])), [index]);

  const [state, setState] = useState<SearchState>(EMPTY_STATE);
  const [panel, setPanel] = useState(false);
  const ready = useRef(false); // don't write the URL until it has been read once
  const lastQs = useRef<string | null>(null);

  const onUrl = useCallback((qs: string) => {
    ready.current = true;
    if (qs === lastQs.current) return;
    lastQs.current = qs;
    setState(paramsToState(new URLSearchParams(qs)));
  }, []);

  // state → URL (debounced so typing doesn't spam history)
  useEffect(() => {
    if (!ready.current) return;
    const qs = stateToParams(state).toString();
    if (qs === lastQs.current) return;
    const t = window.setTimeout(() => {
      lastQs.current = qs;
      window.history.replaceState(window.history.state, "", `${window.location.pathname}${qs ? `?${qs}` : ""}`);
    }, 250);
    return () => window.clearTimeout(t);
  }, [state]);

  const result = useMemo(() => search(index, state), [index, state]);

  const visibleFacets = FACETS.filter(
    (f) => result.available[f.key].length >= 2 || (state.facets[f.key]?.length ?? 0) > 0,
  );

  const toggle = (key: FacetKey, value: string) =>
    setState((s) => {
      const cur = s.facets[key] ?? [];
      const next = cur.includes(value) ? cur.filter((v) => v !== value) : [...cur, value];
      return { ...s, facets: { ...s.facets, [key]: next } };
    });
  const clearFacet = (key: FacetKey) => setState((s) => ({ ...s, facets: { ...s.facets, [key]: [] } }));
  const clearAll = () => setState((s) => ({ ...EMPTY_STATE, sort: s.sort }));

  const pills: { label: string; remove: () => void }[] = [];
  if (state.q.trim()) pills.push({ label: `“${state.q.trim()}”`, remove: () => setState((s) => ({ ...s, q: "" })) });
  for (const f of FACETS) for (const v of state.facets[f.key] ?? []) pills.push({ label: v, remove: () => toggle(f.key, v) });
  if (state.inStock) pills.push({ label: "In stock", remove: () => setState((s) => ({ ...s, inStock: false })) });
  const activeCount = pills.length;

  const effectiveSort: SortKey = state.sort === "featured" && state.q.trim() ? "relevance" : state.sort;
  const quick = QUICK[category].filter((k) => result.available[k].length >= 2);

  return (
    <>
      <Suspense fallback={null}>
        <UrlSync onUrl={onUrl} />
      </Suspense>

      {/* ---------- filter bar ---------- */}
      <section className="v5-shopbar" aria-label="Search and filter">
        <div className="v5wrap v5-shopbar-row">
          <label className="v5-search">
            <span className="v5-sr">Search {category} pieces</span>
            <HugeiconsIcon icon={Search01Icon} size={18} strokeWidth={1.6} />
            <input
              type="search"
              value={state.q}
              placeholder={category === "medical" ? "Search by colour, length, cap… e.g. “brown 16 inch”" : "Search wigs & toppers… e.g. “curly blonde under 1000”"}
              onChange={(e) => setState((s) => ({ ...s, q: e.target.value }))}
              onKeyDown={(e) => { if (e.key === "Escape") setState((s) => ({ ...s, q: "" })); }}
              autoComplete="off"
              spellCheck={false}
            />
            {state.q ? (
              <button type="button" className="v5-search-clear" onClick={() => setState((s) => ({ ...s, q: "" }))} aria-label="Clear search">
                <HugeiconsIcon icon={Cancel01Icon} size={16} strokeWidth={1.8} />
              </button>
            ) : null}
          </label>

          <button
            type="button"
            className={`v5-chip v5-chip-lg${panel ? " is-on" : ""}`}
            aria-expanded={panel}
            aria-controls="v5-filter-panel"
            onClick={() => setPanel((o) => !o)}
          >
            <HugeiconsIcon icon={FilterHorizontalIcon} size={17} strokeWidth={1.7} />
            Filters
            {activeCount > 0 ? <span className="v5-chip-badge v5tnum">{activeCount}</span> : null}
          </button>

          <label className="v5-sort">
            <span>Sort</span>
            <span className="v5-select">
              <select value={effectiveSort} onChange={(e) => setState((s) => ({ ...s, sort: e.target.value as SortKey }))}>
                {SORTS.filter((s) => s.key !== "relevance" || state.q.trim()).map((s) => (
                  <option key={s.key} value={s.key}>{s.label}</option>
                ))}
              </select>
              <HugeiconsIcon icon={ArrowDown01Icon} size={16} strokeWidth={1.7} />
            </span>
          </label>
        </div>

        {/* quick chips (the canvas chip row) */}
        <div className="v5wrap v5-quickrow">
          <button type="button" className="v5-chip" aria-pressed={quick.every((k) => !(state.facets[k]?.length))} onClick={() => quick.forEach(clearFacet)}>
            All
          </button>
          {quick.map((k) =>
            result.available[k].map((v) => {
              const on = state.facets[k]?.includes(v) ?? false;
              const n = result.counts[k][v] ?? 0;
              return (
                <button key={`${k}-${v}`} type="button" className="v5-chip" aria-pressed={on} disabled={!on && n === 0} onClick={() => toggle(k, v)}>
                  {v}
                  <span className="v5-chip-n v5tnum">{n}</span>
                </button>
              );
            }),
          )}
        </div>

        {/* full filter panel */}
        <div id="v5-filter-panel" className="v5wrap v5-panel" hidden={!panel}>
          <div className="v5-panel-grid">
            {visibleFacets.map((f) => (
              <fieldset key={f.key} className="v5-facet">
                <legend>
                  {f.label}
                  {(state.facets[f.key]?.length ?? 0) > 0 ? (
                    <button type="button" className="v5-facet-clear" onClick={() => clearFacet(f.key)}>Clear</button>
                  ) : null}
                </legend>
                <div className="v5-facet-opts">
                  {result.available[f.key].map((v) => {
                    const on = state.facets[f.key]?.includes(v) ?? false;
                    const n = result.counts[f.key][v] ?? 0;
                    return (
                      <button key={v} type="button" className="v5-chip v5-chip-sm" aria-pressed={on} disabled={!on && n === 0} onClick={() => toggle(f.key, v)}>
                        {v}
                        <span className="v5-chip-n v5tnum">{n}</span>
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            ))}
            <fieldset className="v5-facet">
              <legend>Availability</legend>
              <label className="v5-switch">
                <input type="checkbox" checked={state.inStock} onChange={(e) => setState((s) => ({ ...s, inStock: e.target.checked }))} />
                <span aria-hidden="true" />
                In stock only
              </label>
            </fieldset>
          </div>
          <div className="v5-panel-foot">
            <button type="button" className="v5ul v5-textlink" onClick={clearAll} disabled={activeCount === 0}>
              Clear all filters
            </button>
            <button type="button" className="v5btn v5btn-ink v5-panel-done" onClick={() => setPanel(false)}>
              Show {result.items.length} piece{result.items.length === 1 ? "" : "s"}
            </button>
          </div>
        </div>
      </section>

      {/* ---------- results ---------- */}
      <section id={anchor} className="v5wrap v5-results">
        <div className="v5-results-head">
          <p className="v5-results-count" aria-live="polite">
            Showing <b className="v5tnum">{result.items.length}</b> of <span className="v5tnum">{result.total}</span> pieces
          </p>
          {pills.length > 0 ? (
            <div className="v5-pills">
              {pills.map((pl) => (
                <button key={pl.label} type="button" className="v5-pillx" onClick={pl.remove} aria-label={`Remove filter ${pl.label}`}>
                  {pl.label}
                  <HugeiconsIcon icon={Cancel01Icon} size={13} strokeWidth={2} />
                </button>
              ))}
              {pills.length > 1 ? (
                <button type="button" className="v5ul v5-textlink v5-pills-clear" onClick={clearAll}>Clear all</button>
              ) : null}
            </div>
          ) : null}
        </div>

        {result.items.length > 0 ? (
          <div className="v5-grid">
            {result.items.map((p) => (
              <ShopCard key={p.slug} p={p} a={attrsBySlug.get(p.slug)!} />
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="v5-empty">
            <h2 className="v5-h2-sm">Pieces are being curated.</h2>
            <p className="v5-muted">
              We&apos;re preparing this collection. In the meantime, book a private consultation and
              we&apos;ll match you personally.
            </p>
            <Link className="v5btn v5btn-ink" href={category === "medical" ? "/booking?medical=1" : "/booking"}>
              Book a consultation <HugeiconsIcon icon={ArrowRight02Icon} size={18} strokeWidth={1.5} />
            </Link>
          </div>
        ) : (
          <div className="v5-empty">
            <h2 className="v5-h2-sm">Nothing matches — yet.</h2>
            <p className="v5-muted">
              Try loosening a filter or a word. Or tell us what you&apos;re after and we&apos;ll find
              (or build) it with you.
            </p>
            <div className="v5-pills">
              {pills.slice(0, 4).map((pl) => (
                <button key={pl.label} type="button" className="v5-pillx" onClick={pl.remove}>
                  Remove {pl.label}
                  <HugeiconsIcon icon={Cancel01Icon} size={13} strokeWidth={2} />
                </button>
              ))}
            </div>
            <div className="v5-actions">
              <button type="button" className="v5btn v5btn-ink" onClick={clearAll}>Show everything</button>
              <Link className="v5ul v5-textlink" href={category === "medical" ? "/booking?medical=1" : "/builder"}>
                {category === "medical" ? "Book a private fitting" : "Build a custom piece"} →
              </Link>
            </div>
          </div>
        )}
      </section>
    </>
  );
}
