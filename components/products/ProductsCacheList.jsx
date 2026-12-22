"use client";

// Speed Pass — cache-first products list.
// Paints instantly from the local cache (or shows a loading state on
// the very first visit), then refreshes from the API in the
// background. The server remains the source of truth; this component
// never writes business data anywhere but the cache.
//
// MEDIUM #22 fix (16 Dec 2026): search + pagination over the cached
// catalogue, so products beyond the first page are reachable. The
// cache refresh already pages through the whole catalogue (bounded
// at 5,000), so searching here covers every product, online or off.

import { useMemo, useState } from "react";

import { useCacheFirstList } from "@/hooks/useCacheFirstList";

import ProductList from "./ProductList";

const PAGE_SIZE = 24;

export default function ProductsCacheList() {
  const { items, loading, refreshing } = useCacheFirstList("products");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter((product) =>
      [product.name, product.sku, product.barcode, product.category?.name]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(q)),
    );
  }, [items, search]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const pageItems = filtered.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE,
  );

  if (loading) {
    return (
      <div className="rounded-xl border p-6 text-center text-text-secondary">
        Loading products…
      </div>
    );
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <input
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder="Search products by name, SKU or barcode…"
          className="min-w-56 flex-1 rounded-md border border-border bg-surface px-3 py-2 text-sm"
        />
        <p className="text-sm text-text-secondary">
          {filtered.length} product{filtered.length === 1 ? "" : "s"}
          {search.trim() ? " found" : ""}
        </p>
      </div>

      {items.length >= 5000 && (
        <p className="mb-3 text-xs text-amber-700">
          Showing the first 5,000 cached products — use Quick Sale search
          for anything beyond that.
        </p>
      )}

      {refreshing && (
        <p className="mb-3 text-xs text-text-secondary">Refreshing…</p>
      )}

      <ProductList products={pageItems} />

      {pageCount > 1 && (
        <div className="mt-6 flex items-center justify-center gap-3">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setPage(safePage - 1)}
            className="rounded-md border border-border px-3 py-1.5 text-sm disabled:opacity-50"
          >
            ← Previous
          </button>
          <span className="text-sm text-text-secondary">
            Page {safePage} of {pageCount}
          </span>
          <button
            type="button"
            disabled={safePage >= pageCount}
            onClick={() => setPage(safePage + 1)}
            className="rounded-md border border-border px-3 py-1.5 text-sm disabled:opacity-50"
          >
            Next →
          </button>
        </div>
      )}
    </div>
  );
}
