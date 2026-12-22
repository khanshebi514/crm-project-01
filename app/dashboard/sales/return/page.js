"use client";

import { Suspense, useEffect, useState } from "react";

import { useSearchParams } from "next/navigation";

import ConfirmModal from "@/components/ui/ConfirmModal";

function ReturnSaleContent() {
  const searchParams = useSearchParams();

  const [number, setNumber] = useState(searchParams.get("number") || "");

  const [sale, setSale] = useState(null);

  const [searching, setSearching] = useState(false);

  const [error, setError] = useState("");

  const [confirmMode, setConfirmMode] = useState(null);

  const [processing, setProcessing] = useState(false);

  const [done, setDone] = useState("");

  const [quantities, setQuantities] = useState({});

  async function lookup(value) {
    const query = (value ?? number).trim();

    if (!query) {
      return;
    }

    setError("");

    setDone("");

    setSale(null);

    setSearching(true);

    try {
      const response = await fetch(
        `/api/sales/lookup?number=${encodeURIComponent(query)}`,
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Sale not found");
      }

      setSale(data.sale);

      setQuantities({});
    } catch (err) {
      setError(err.message);
    } finally {
      setSearching(false);
    }
  }

  useEffect(() => {
    const initial = searchParams.get("number");

    if (initial) {
      const timer = setTimeout(() => lookup(initial), 0);

      return () => clearTimeout(timer);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Items the customer still has (sold minus already returned), per line.
  function remainingFor(item) {
    return Math.max(item.quantity - (item.returnedQuantity || 0), 0);
  }

  const selectedItems = sale
    ? sale.items
        .map((item) => ({
          itemId: item.id,

          quantity: Math.min(
            Number(quantities[item.id] || 0),
            remainingFor(item),
          ),

          item,
        }))
        .filter((entry) => entry.quantity > 0)
    : [];

  const grossReturnValue = selectedItems.reduce(
    (sum, entry) =>
      sum + (entry.item.lineTotal / entry.item.quantity) * entry.quantity,
    0,
  );

  // Server prorates the sale-level discount over returned goods;
  // estimate the same way so the preview matches the result.
  const estimatedReturnValue =
    sale && sale.subtotal > 0
      ? grossReturnValue * (1 - sale.discount / sale.subtotal)
      : grossReturnValue;

  const estimatedCashRefund = sale
    ? Math.max(
        0,
        sale.paidAmount - (sale.total - estimatedReturnValue),
      )
    : 0;

  async function handleReverse() {
    if (!sale || !confirmMode) {
      return;
    }

    setProcessing(true);

    setError("");

    try {
      if (confirmMode === "ITEMS") {
        const response = await fetch(`/api/sales/${sale.id}/return-items`, {
          method: "POST",

          headers: {
            "Content-Type": "application/json",
          },

          body: JSON.stringify({
            items: selectedItems.map((entry) => ({
              itemId: entry.itemId,

              quantity: entry.quantity,
            })),
          }),
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(data.message || "Could not return these items");
        }

        const message = `Items returned — Rs ${Number(data.returnedValue).toLocaleString()} worth of goods back in stock${
          data.cashRefund > 0
            ? `, Rs ${Number(data.cashRefund).toLocaleString()} marked refunded to the customer`
            : ""
        }.`;

        setConfirmMode(null);

        await lookup(sale.saleNumber);

        setDone(message);
      } else {
        const response = await fetch(
          `/api/sales/${sale.id}/${confirmMode === "RETURN" ? "return" : "cancel"}`,
          {
            method: "POST",
          },
        );

        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(data.message || "Could not reverse this sale");
        }

        setSale({
          ...sale,

          status: data.sale.status,

          dueAmount: 0,
        });

        setDone(
          confirmMode === "RETURN"
            ? "Sale returned — all items are back in stock and the payment has been adjusted."
            : "Sale canceled — all items are back in stock and the payment has been adjusted.",
        );

        setConfirmMode(null);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setProcessing(false);
    }
  }

  const reversed =
    sale && (sale.status === "REFUNDED" || sale.status === "CANCELED");

  return (
    <div className="space-y-6">
      <section className="sai-page-header">
        <h1 className="text-2xl font-bold">Return Sale</h1>

        <p className="sai-page-description">
          Enter the Sale ID printed on the receipt. The whole sale comes back
          into stock and its payment is adjusted automatically.
        </p>
      </section>

      <div className="flex max-w-xl gap-2">
        <input
          value={number}
          onChange={(e) => setNumber(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              lookup();
            }
          }}
          placeholder="Sale ID — e.g. SALE-1730...-1234"
          className="sai-input flex-1"
        />

        <button
          onClick={() => lookup()}
          disabled={searching}
          className="rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground disabled:opacity-60"
        >
          {searching ? "Searching..." : "Find Sale"}
        </button>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      {done && (
        <div className="rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-800">
          {done}
        </div>
      )}

      {sale && (
        <section className="sai-card p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-lg font-semibold">{sale.saleNumber}</h3>

              <p className="mt-1 text-sm text-text-secondary">
                {sale.customer
                  ? `${sale.customer.name}${sale.customer.phone ? ` · ${sale.customer.phone}` : ""}`
                  : "Walk-in customer"}{" "}
                · {new Date(sale.soldAt).toLocaleString()}
              </p>
            </div>

            <span
              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                reversed
                  ? "bg-red-100 text-red-700"
                  : "bg-surface-secondary text-text-primary"
              }`}
            >
              {sale.status}
            </span>
          </div>

          <div className="mt-4 space-y-2">
            {sale.items.map((item) => {
              const remaining = remainingFor(item);

              return (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2 text-sm last:border-0"
                >
                  <span>
                    {item.product?.name || "Product"} × {item.quantity}
                    {item.returnedQuantity > 0 && (
                      <span className="text-text-secondary">
                        {" "}
                        · returned {item.returnedQuantity}
                      </span>
                    )}
                    <span className="text-text-secondary">
                      {" "}
                      · with customer {remaining}
                    </span>
                  </span>

                  <span className="flex items-center gap-2">
                    <span className="font-medium">
                      Rs {Number(item.lineTotal).toLocaleString()}
                    </span>

                    {!reversed && remaining > 0 && (
                      <input
                        type="number"
                        min="0"
                        max={remaining}
                        step="any"
                        value={quantities[item.id] ?? ""}
                        onChange={(e) =>
                          setQuantities({
                            ...quantities,

                            [item.id]: e.target.value,
                          })
                        }
                        placeholder="Return qty"
                        className="sai-input w-28 px-2 py-1.5 text-xs"
                      />
                    )}
                  </span>
                </div>
              );
            })}
          </div>

          {!reversed && selectedItems.length > 0 && (
            <div className="mt-4 rounded-lg bg-surface-secondary p-3 text-sm">
              Returning goods worth{" "}
              <strong>
                Rs {Math.round(estimatedReturnValue).toLocaleString()}
              </strong>
              {estimatedCashRefund > 0 && (
                <>
                  {" "}
                  — customer already paid for these, so{" "}
                  <strong>
                    Rs {Math.round(estimatedCashRefund).toLocaleString()}
                  </strong>{" "}
                  will be marked refunded
                </>
              )}
              {estimatedCashRefund <= 0 && (
                <> — the amount will come off what the customer owes</>
              )}
              .
            </div>
          )}

          <div className="mt-4 space-y-1 text-sm">
            <p className="flex justify-between">
              <span className="text-text-secondary">Total</span>
              <strong>Rs {sale.total.toLocaleString()}</strong>
            </p>

            <p className="flex justify-between">
              <span className="text-text-secondary">Paid by customer</span>
              <strong>Rs {sale.paidAmount.toLocaleString()}</strong>
            </p>

            <p className="flex justify-between">
              <span className="text-text-secondary">Due</span>
              <strong>Rs {sale.dueAmount.toLocaleString()}</strong>
            </p>
          </div>

          {!reversed ? (
            <div className="mt-5 flex flex-wrap gap-2">
              <button
                onClick={() => setConfirmMode("ITEMS")}
                disabled={selectedItems.length === 0}
                className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50"
              >
                Return Selected Items
              </button>

              <button
                onClick={() => setConfirmMode("RETURN")}
                className="rounded-md border border-border px-4 py-2 text-sm font-medium"
              >
                Return Entire Sale
              </button>

              <button
                onClick={() => setConfirmMode("CANCEL")}
                className="rounded-md border border-border px-4 py-2 text-sm text-red-600"
              >
                Cancel Sale
              </button>
            </div>
          ) : (
            <p className="mt-5 text-sm text-text-secondary">
              This sale has already been{" "}
              {sale.status === "REFUNDED" ? "returned" : "canceled"} — its stock
              and payments are adjusted.
            </p>
          )}
        </section>
      )}

      <ConfirmModal
        open={!!confirmMode}
        title={
          confirmMode === "ITEMS"
            ? "Return Selected Items"
            : confirmMode === "RETURN"
              ? "Return Entire Sale"
              : "Cancel Sale"
        }
        description={
          confirmMode === "ITEMS"
            ? `Return the selected items of ${sale?.saleNumber} (goods worth Rs ${Math.round(estimatedReturnValue).toLocaleString()})? They go back into stock${
                estimatedCashRefund > 0
                  ? ` and Rs ${Math.round(estimatedCashRefund).toLocaleString()} will be marked refunded`
                  : " and the customer's due will reduce"
              }.`
            : confirmMode === "RETURN"
              ? `Return ${sale?.saleNumber}? Every item goes back into stock and Rs ${sale?.paidAmount?.toLocaleString()} paid will be marked refunded. The customer's khata adjusts automatically.`
              : `Cancel ${sale?.saleNumber}? Every item goes back into stock and any payment is marked refunded. The customer's khata adjusts automatically.`
        }
        confirmText={
          confirmMode === "ITEMS"
            ? "Return Items"
            : confirmMode === "RETURN"
              ? "Return Sale"
              : "Cancel Sale"
        }
        danger
        loading={processing}
        onConfirm={handleReverse}
        onClose={() => setConfirmMode(null)}
      />
    </div>
  );
}

export default function ReturnSalePage() {
  return (
    <Suspense fallback={<p className="text-sm">Loading...</p>}>
      <ReturnSaleContent />
    </Suspense>
  );
}
