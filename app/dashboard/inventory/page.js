"use client";

import { Fragment, useEffect, useMemo, useState } from "react";

import { getInventory } from "@/lib/inventory/stock-client";

import InlineStockAdjust from "@/components/inventory/InlineStockAdjust";

const MOVEMENT_LABELS = {
  OPENING_STOCK: "Opening Stock",
  PURCHASE: "Purchase",
  SALE: "Sale",
  SALE_RETURN: "Sale Return",
  PURCHASE_RETURN: "Purchase Return",
  ADJUSTMENT_IN: "Adjustment In",
  ADJUSTMENT_OUT: "Adjustment Out",
};

export default function InventoryPage() {
  const [items, setItems] = useState([]);

  const [movements, setMovements] = useState([]);

  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");

  const [adjusting, setAdjusting] = useState(null);

  async function loadInventory() {
    try {
      const data = await getInventory();

      setItems(data.items);

      setMovements(data.movements);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadInventory();
  }, []);

  function handleAdjusted() {
    setAdjusting(null);

    loadInventory();
  }

  const filtered = items.filter((item) =>
    item.name.toLowerCase().includes(search.toLowerCase()),
  );

  const summary = useMemo(() => {
    const tracked = items.filter((item) => item.trackStock);

    return {
      totalProducts: items.length,

      lowStock: tracked.filter((item) => item.isLowStock).length,

      outOfStock: tracked.filter((item) => item.balance <= 0).length,

      stockValue: tracked.reduce(
        (sum, item) => sum + item.balance * (item.purchasePrice ?? 0),
        0,
      ),
    };
  }, [items]);

  return (
    <div className="space-y-6">
      <section className="sai-page-header">
        <h1 className="text-2xl font-bold">Inventory</h1>

        <p className="sai-page-description">
          Live stock levels from every stock movement — sales, purchases and
          adjustments.
        </p>
      </section>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="sai-card p-4">
          <p className="text-sm text-text-secondary">Products</p>
          <p className="mt-1 text-2xl font-bold">{summary.totalProducts}</p>
        </div>

        <div className="sai-card p-4">
          <p className="text-sm text-text-secondary">Low Stock</p>
          <p className="mt-1 text-2xl font-bold text-amber-600">
            {summary.lowStock}
          </p>
        </div>

        <div className="sai-card p-4">
          <p className="text-sm text-text-secondary">Out of Stock</p>
          <p className="mt-1 text-2xl font-bold text-red-600">
            {summary.outOfStock}
          </p>
        </div>

        <div className="sai-card p-4">
          <p className="text-sm text-text-secondary">Stock Value (cost)</p>
          <p className="mt-1 text-2xl font-bold">
            Rs {summary.stockValue.toLocaleString()}
          </p>
        </div>
      </div>

      <input
        placeholder="Search products..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="sai-input max-w-sm"
      />

      {loading ? (
        <p className="text-sm text-text-secondary">Loading inventory...</p>
      ) : (
        <div className="sai-card overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="border-b border-border bg-surface-secondary text-left">
                <th className="px-4 py-3 font-medium">Product</th>
                <th className="px-4 py-3 font-medium">SKU</th>
                <th className="px-4 py-3 text-right font-medium">In Stock</th>
                <th className="px-4 py-3 text-right font-medium">Minimum</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>

            <tbody>
              {filtered.map((item) => (
                <Fragment key={item.id}>
                <tr
                  className="border-b border-border last:border-0 hover:bg-surface-secondary"
                >
                  <td className="px-4 py-3 font-medium text-text-primary">
                    {item.name}
                  </td>

                  <td className="px-4 py-3">{item.sku || "—"}</td>

                  <td className="px-4 py-3 text-right font-semibold">
                    {item.trackStock
                      ? `${item.balance}${item.baseUnitCode ? ` ${item.baseUnitCode}` : ""}`
                      : "—"}
                  </td>

                  <td className="px-4 py-3 text-right">
                    {item.minimumStock ?? "—"}
                    {item.minimumStock != null && item.baseUnitCode
                      ? ` ${item.baseUnitCode}`
                      : ""}
                  </td>

                  <td className="px-4 py-3">
                    {!item.trackStock ? (
                      <span className="text-text-secondary">Not tracked</span>
                    ) : item.balance <= 0 ? (
                      <span className="font-medium text-red-600">
                        Out of stock
                      </span>
                    ) : item.isLowStock ? (
                      <span className="font-medium text-amber-600">
                        Low stock
                      </span>
                    ) : (
                      <span className="font-medium text-green-600">In stock</span>
                    )}
                  </td>

                  <td className="px-4 py-3 text-right">
                    {item.trackStock && (
                      <button
                        onClick={() =>
                          setAdjusting(
                            adjusting?.id === item.id ? null : item,
                          )
                        }
                        className="rounded-md border border-border px-3 py-1.5 text-xs"
                      >
                        {adjusting?.id === item.id ? "Close" : "Adjust"}
                      </button>
                    )}
                  </td>
                </tr>

                {adjusting?.id === item.id && (
                  <tr className="border-b border-border bg-surface-secondary">
                    <td colSpan={6} className="px-4 py-3">
                      <InlineStockAdjust
                        product={item}
                        onDone={handleAdjusted}
                        onCancel={() => setAdjusting(null)}
                      />
                    </td>
                  </tr>
                )}
                </Fragment>
              ))}

              {filtered.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-8 text-center text-text-secondary"
                  >
                    No products found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      <section className="sai-card p-5">
        <h3 className="sai-section-title">Recent Stock Movements</h3>

        <div className="mt-4 space-y-2">
          {movements.slice(0, 15).map((movement) => (
            <div
              key={movement.id}
              className="flex items-center justify-between border-b border-border pb-2 text-sm last:border-0"
            >
              <span>
                <strong>{movement.product?.name}</strong> —{" "}
                {MOVEMENT_LABELS[movement.type] || movement.type}
                {movement.notes ? ` (${movement.notes})` : ""}
              </span>

              <span className="text-text-secondary">
                {new Date(movement.occurredAt).toLocaleDateString()} ·{" "}
                {movement.quantity}
              </span>
            </div>
          ))}

          {movements.length === 0 && (
            <p className="text-sm text-text-secondary">
              No stock movements yet. Movements appear here as you sell, purchase
              or adjust stock.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
