"use client";

// Speed Pass: the sales list is cache-first on the client — it paints
// the recent sales from the local cache instantly (offline too) and
// refreshes from the API in the background. Full sale detail, returns
// and receipts still come from the server, which stays the source of
// truth for every sale.

import Link from "next/link";

import SalesHistory from "@/components/sales/SalesHistory";

import { useCacheFirstList } from "@/hooks/useCacheFirstList";

export default function SalesPage() {
  const { items: sales, loading, refreshing } = useCacheFirstList("sales");

  return (
    <div>
      <section
        className="
          mb-6
          flex
          flex-col
          gap-4
          sm:flex-row
          sm:items-end
          sm:justify-between
        "
      >
        <div>
          <h2 className="sai-page-title">Sales</h2>

          <p className="sai-page-description">
            View previous sales and create new orders.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/dashboard/sales/return"
            className="
              inline-flex
              w-fit
              items-center
              justify-center
              rounded-md
              border
              border-border
              px-4
              py-2
              text-sm
              font-medium
              transition
            "
          >
            Return Sale
          </Link>

          <Link
            href="/dashboard/sales/new"
            className="
              inline-flex
              w-fit
              items-center
              justify-center
              rounded-md
              bg-primary
              px-4
              py-2
              text-sm
              font-medium
              text-primary-foreground
              transition
              hover:bg-primary-hover
            "
          >
            + New Sale
          </Link>
        </div>
      </section>

      {loading ? (
        <div
          className="
            rounded-lg
            border
            border-border
            bg-surface
            px-5
            py-10
            text-center
            text-text-secondary
          "
        >
          Loading sales…
        </div>
      ) : (
        <>
          {refreshing && (
            <p className="mb-3 text-xs text-text-secondary">Refreshing…</p>
          )}

          <SalesHistory sales={sales} />
        </>
      )}
    </div>
  );
}
