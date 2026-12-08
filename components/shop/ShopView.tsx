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
  Tick02Icon,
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

/* The shop from the canvas "Shop" frame, driven by lib/shopSearch.
   Layout: search, sort and every filter in a sticky sidebar on the left, the
   product grid on the right (on phones the sidebar opens from a "Filters"
   button). Server-rendered with every product (fast first paint, crawlable);
   on the client the URL is the source of truth (?q=&length=&texture=…), so
   filtered views are shareable, survive reloads, and same-page nav links such
   as "Colour" filters on the same page re-filter without a page load. */

type Props = {
  products: CatalogProduct[];
  category: "medical" | "fashion" | "toppers" | "accessories";
  anchor: string;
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
  const [sheet, setSheet] = useState(false); // phone filter sheet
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

  // Close the phone sheet with Escape.
  useEffect(() => {
    if (!sheet) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setSheet(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sheet]);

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
  const clearAll = () => setState((s) => ({ ...EMPTY_STATE, sort: s.sort }));

  const pills: { label: string; remove: () => void }[] = [];
  if (state.q.trim()) pills.push({ label: `“${state.q.trim()}”`, remove: () => setState((s) => ({ ...s, q: "" })) });
  for (const f of FACETS) for (const v of state.facets[f.key] ?? []) pills.push({ label: v, remove: () => toggle(f.key, v) });
  if (state.inStock) pills.push({ label: "In stock", remove: () => setState((s) => ({ ...s, inStock: false })) });
  const activeCount = pills.length;

  const effectiveSort: SortKey = state.sort === "featured" && state.q.trim() ? "relevance" : state.sort;

  return (
    <>
      <Suspense fallback={null}>
        <UrlSync onUrl={onUrl} />
      </Suspense>

      <section id={anchor} className="v5wrap v5-shoplayout">
        {/* ---------- sidebar: search, sort, filters ---------- */}
        <aside id="v5-filter-panel" className={`v5-side${sheet ? " is-open" : ""}`} aria-label="Search and filter">
          <div className="v5-side-sheethead">
            <b>Filters</b>
            <button type="button" className="v5-search-clear" onClick={() => setSheet(false)} aria-label="Close filters">
              <HugeiconsIcon icon={Cancel01Icon} size={18} strokeWidth={1.8} />
            </button>
          </div>

          <label className="v5-search v5-side-search">
            <span className="v5-sr">Search {category} pieces</span>
            <HugeiconsIcon icon={Search01Icon} size={18} strokeWidth={1.6} />
            <input
              type="search"
              value={state.q}
              placeholder={category === "fashion" ? "Search, e.g. curly blonde" : category === "accessories" ? "Search accessories" : "Search, e.g. brown 16″"}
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

          <label className="v5-side-sort">
            <span>Sort by</span>
            <span className="v5-select">
              <select value={effectiveSort} onChange={(e) => setState((s) => ({ ...s, sort: e.target.value as SortKey }))}>
                {SORTS.filter((s) => s.key !== "relevance" || state.q.trim()).map((s) => (
                  <option key={s.key} value={s.key}>{s.label}</option>
                ))}
              </select>
              <HugeiconsIcon icon={ArrowDown01Icon} size={16} strokeWidth={1.7} />
            </span>
          </label>

          <div className="v5-side-head">
            <span>Filter</span>
            {activeCount > 0 ? (
              <button type="button" className="v5-facet-clear" onClick={clearAll}>Clear all ({activeCount})</button>
            ) : null}
          </div>

          {visibleFacets.map((f, fi) => {
            const picked = state.facets[f.key]?.length ?? 0;
            // Only options that would return something (or are already ticked).
            const opts = result.available[f.key].filter((v) => (state.facets[f.key]?.includes(v) ?? false) || (result.counts[f.key][v] ?? 0) > 0);
            if (opts.length === 0) return null;
            return (
            <details key={f.key} className="v5-sfacet" open={fi < 3 || picked > 0}>
              <summary>
                {f.label}
                {picked > 0 ? <span className="v5-sfacet-n v5tnum">{picked}</span> : null}
                <HugeiconsIcon icon={ArrowDown01Icon} size={15} strokeWidth={1.8} />
              </summary>
              <ul>
                {opts.map((v) => {
                  const on = state.facets[f.key]?.includes(v) ?? false;
                  const n = result.counts[f.key][v] ?? 0;
                  return (
                    <li key={v}>
                      <label className="v5-scheck">
                        <input type="checkbox" checked={on} onChange={() => toggle(f.key, v)} />
                        <span className="v5-scheck-box" aria-hidden="true">{on ? <HugeiconsIcon icon={Tick02Icon} size={12} strokeWidth={2.6} /> : null}</span>
                        <span className="v5-scheck-label">{v}</span>
                        <span className="v5-scheck-n v5tnum">{n}</span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </details>
            );
          })}

          <fieldset className="v5-sfacet v5-sfacet-plain">
            <legend>Availability</legend>
            <label className="v5-switch">
              <input type="checkbox" checked={state.inStock} onChange={(e) => setState((s) => ({ ...s, inStock: e.target.checked }))} />
              <span aria-hidden="true" />
              In stock only
            </label>
          </fieldset>

          <div className="v5-side-sheetfoot">
            <button type="button" className="v5btn v5btn-ink" onClick={() => setSheet(false)}>
              Show {result.items.length} piece{result.items.length === 1 ? "" : "s"}
            </button>
          </div>
        </aside>
        {sheet ? <button type="button" className="v5-side-veil" aria-label="Close filters" onClick={() => setSheet(false)} /> : null}

        {/* ---------- results ---------- */}
        <div className="v5-results">
          <div className="v5-results-head">
            <button
              type="button"
              className="v5-chip v5-chip-lg v5-side-open"
              aria-expanded={sheet}
              aria-controls="v5-filter-panel"
              onClick={() => setSheet(true)}
            >
              <HugeiconsIcon icon={FilterHorizontalIcon} size={17} strokeWidth={1.7} />
              Filters
              {activeCount > 0 ? <span className="v5-chip-badge v5tnum">{activeCount}</span> : null}
            </button>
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
              </div>
            ) : null}
          </div>

          {result.items.length > 0 ? (
            <div className="v5-grid v5-grid-side">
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
              <Link className="v5btn v5btn-ink" href={category === "fashion" ? "/booking" : "/booking?medical=1"}>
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
                <Link className="v5ul v5-textlink" href={category === "fashion" ? "/builder" : "/booking?medical=1"}>
                  {category === "fashion" ? "Build a custom piece" : "Book a private fitting"} →
                </Link>
              </div>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
