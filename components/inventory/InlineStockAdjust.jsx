"use client";

import { useState } from "react";

import { adjustStock } from "@/lib/inventory/stock-client";

// Inline stock adjustment rendered directly inside the inventory table
// row — no modal, no page change.
export default function InlineStockAdjust({ product, onDone, onCancel }) {
  const [direction, setDirection] = useState("IN");

  const [quantity, setQuantity] = useState("");

  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");

  async function handleSave() {
    setError("");

    const qty = Number(quantity);

    if (!qty || qty <= 0) {
      setError("Enter a quantity greater than zero");

      return;
    }

    if (direction === "OUT" && qty > product.balance) {
      setError(`Only ${product.balance} in stock`);

      return;
    }

    setSaving(true);

    try {
      await adjustStock({
        productId: product.id,

        direction,

        quantity: qty,
      });

      onDone();
    } catch (err) {
      setError(err.message || "Failed to adjust stock");

      setSaving(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-xs text-text-secondary">
        Stock: <strong>{product.balance}</strong>
      </span>

      <div className="flex overflow-hidden rounded-md border border-border">
        <button
          type="button"
          onClick={() => setDirection("IN")}
          className={`px-3 py-1.5 text-xs font-medium ${
            direction === "IN"
              ? "bg-green-600 text-white"
              : "bg-surface text-text-secondary"
          }`}
        >
          + In
        </button>

        <button
          type="button"
          onClick={() => setDirection("OUT")}
          className={`px-3 py-1.5 text-xs font-medium ${
            direction === "OUT"
              ? "bg-red-600 text-white"
              : "bg-surface text-text-secondary"
          }`}
        >
          − Out
        </button>
      </div>

      <input
        type="number"
        min="0"
        step="0.001"
        autoFocus
        placeholder="Qty"
        value={quantity}
        onChange={(e) => setQuantity(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            handleSave();
          }
        }}
        className="sai-input w-24 px-2 py-1.5 text-xs"
      />

      <button
        type="button"
        onClick={handleSave}
        disabled={saving}
        className="rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground disabled:opacity-60"
      >
        {saving ? "Saving..." : "Save"}
      </button>

      <button
        type="button"
        onClick={onCancel}
        className="rounded-md border border-border px-3 py-1.5 text-xs"
      >
        Cancel
      </button>

      {error && <span className="text-xs text-red-600">{error}</span>}
    </div>
  );
}
