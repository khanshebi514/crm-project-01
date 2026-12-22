"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";

import { apiClient } from "@/lib/api/api-client";
import { createSale } from "@/lib/sales/sale-client";
import { calculateSaleTotals } from "@/lib/sales/sale-calculator";

import {
  queueSaleForSync,
  isOfflineError,
  triggerSync,
} from "@/lib/offline/sales-queue";

import { refreshCacheForSession } from "@/lib/offline/cache/cache-store";

import CustomerSelector from "./CustomerSelector";
import ProductSearch from "./ProductSearch";
import ProductResults from "./ProductResults";
import SaleCart from "./SaleCart";
import PaymentSelector from "./PaymentSelector";
import SaleSummary from "./SaleSummary";

import Modal from "@/components/ui/Modal";

// Tax rate is typed as a percentage (0-100). Clamp it here so a stray
// "150" or "-5" can never reach the calculator: the backend only rejects
// a negative tax *amount*, and a >100% rate would silently overcharge the
// customer. An empty input stays empty (the calculator treats it as 0).
function parseTaxRate(value) {
  if (value === "" || value === null || value === undefined) return "";

  const rate = Number(value);

  if (!Number.isFinite(rate)) return 0;

  return Math.min(100, Math.max(0, rate));
}

export default function QuickSaleForm() {
  const router = useRouter();

  const [selectedCustomer, setSelectedCustomer] = useState(null);

  const [search, setSearch] = useState("");

  const [products, setProducts] = useState([]);

  const [cart, setCart] = useState([]);

  const [discount, setDiscount] = useState("");

  const [taxRate, setTaxRate] = useState(0);

  const [paymentType, setPaymentType] = useState("PAID");

  const [paymentMethod, setPaymentMethod] = useState("CASH");

  const [receivedAmount, setReceivedAmount] = useState("");

  const [confirmOpen, setConfirmOpen] = useState(false);

  const [saving, setSaving] = useState(false);

  const [saleError, setSaleError] = useState("");

  const [queuedMessage, setQueuedMessage] = useState("");

  /*
    PRODUCT SEARCH
  */

  useEffect(() => {
    const timer = setTimeout(async () => {
      if (!search) {
        setProducts([]);

        return;
      }

      try {
        const result = await apiClient(`/api/products/search?q=${encodeURIComponent(search)}`);

        setProducts(result.products || []);
      } catch (error) {
        console.error("Product search failed", error);

        setProducts([]);
      }
    }, 400);

    return () => clearTimeout(timer);
  }, [search]);

  /*
    CART FUNCTIONS
  */

  function defaultUnitOf(product) {
    const units = product.units || [];

    return (
      units.find((unit) => unit.isDefault) ||
      units[0] || {
        unitId: null,

        unitName: "Piece",

        shortCode: "PC",

        conversion: 1,

        sellingPrice: product.salePrice,
      }
    );
  }

  function stockCapFor(item) {
    if (!item.trackStock || typeof item.stock !== "number") {
      return null;
    }

    // Stock is kept in base units; the cap in the sold unit divides by
    // the conversion (e.g. 10 kg in stock = 20 half-kg packs).
    return item.stock / (item.conversion || 1);
  }

  function addProduct(product) {
    const unit = defaultUnitOf(product);

    const lineKey = `${product.id}:${unit.unitId ?? "base"}`;

    const existing = cart.find((item) => item.lineKey === lineKey);

    if (existing) {
      const cap = stockCapFor(existing);

      if (cap !== null && existing.quantity + 1 > cap) {
        return;
      }

      setCart(
        cart.map((item) =>
          item.lineKey === lineKey
            ? {
                ...item,

                quantity: item.quantity + 1,
              }
            : item,
        ),
      );
    } else {
      const line = {
        ...product,

        lineKey,

        unitId: unit.unitId,

        unitName: unit.unitName,

        shortCode: unit.shortCode,

        conversion: unit.conversion,

        salePrice: unit.sellingPrice,

        quantity: 1,
      };

      const cap = stockCapFor(line);

      if (cap !== null && cap < 1) {
        return;
      }

      setCart([...cart, line]);
    }
  }

  function updateQuantity(lineKey, quantity) {
    if (quantity <= 0) return;

    setCart(
      cart.map((item) => {
        if (item.lineKey !== lineKey) {
          return item;
        }

        let next = Number(quantity);

        const cap = stockCapFor(item);

        if (cap !== null && next > cap) {
          next = cap;
        }

        return {
          ...item,
          quantity: next,
        };
      }),
    );
  }

  function updateUnit(lineKey, unitId) {
    setCart(
      cart
        .map((item) => {
          if (item.lineKey !== lineKey) {
            return item;
          }

          const unit = (item.units || []).find(
            (u) => (u.unitId ?? "") === unitId,
          );

          if (!unit) {
            return item;
          }

          const updated = {
            ...item,

            lineKey: `${item.id}:${unit.unitId ?? "base"}`,

            unitId: unit.unitId,

            unitName: unit.unitName,

            shortCode: unit.shortCode,

            conversion: unit.conversion,

            salePrice: unit.sellingPrice,
          };

          const cap = stockCapFor(updated);

          if (cap !== null && updated.quantity > cap) {
            updated.quantity = Math.max(cap, 0);
          }

          return updated;
        })
        // Two lines of the same product can land on the same unit after a
        // switch — merge them.
        .reduce((lines, item) => {
          const existing = lines.find((l) => l.lineKey === item.lineKey);

          if (existing) {
            existing.quantity += item.quantity;
          } else {
            lines.push(item);
          }

          return lines;
        }, []),
    );
  }

  function removeProduct(lineKey) {
    setCart(cart.filter((item) => item.lineKey !== lineKey));
  }

  /*
      SALE CALCULATION
  */

  const totals = calculateSaleTotals({
    cart,

    discount,

    taxRate,

    receivedAmount,
  });

  const {
    subtotal,

    discountAmount,

    taxAmount,

    total,

    remaining,
  } = totals;

  async function handleConfirmSale() {
    const payload = {
      customerId: selectedCustomer?.id ?? null,

      items: cart.map((item) => ({
        productId: item.id,

        quantity: item.quantity,

        unitPrice: Number(item.salePrice),

        unitId: item.unitId ?? null,
      })),

      discount: discountAmount,

      tax: taxAmount,

      paidAmount: Number(paymentType === "PAID" ? total : receivedAmount || 0),

      paymentMethod,

      soldAt: new Date().toISOString(),
    };

    try {
      setSaving(true);

      const sale = await createSale(payload);

      setConfirmOpen(false);

      // Speed Pass: refresh the sales + products caches in the
      // background so the lists (and stock figures) are already fresh
      // when the cashier navigates back.
      refreshCacheForSession("sales");

      refreshCacheForSession("products");

      router.push(`/dashboard/sales/${sale.id}/receipt`);
    } catch (error) {
      console.error("SALE FAILED", error);

      // Speed Pass — offline: queue the sale in the local sync queue
      // instead of losing it. The server re-runs the real createSale
      // when the connection returns (stock / khata checks included);
      // if it rejects the sale there, the queue marks it FAILED with
      // the server's message — see the sync indicator in the header.
      if (isOfflineError(error)) {
        try {
          await queueSaleForSync(payload);

          setConfirmOpen(false);

          setCart([]);

          setSelectedCustomer(null);

          setReceivedAmount("");

          setQueuedMessage(
            "No internet — this sale was saved on this device and will sync automatically when the connection returns. You can keep selling.",
          );

          triggerSync();

          return;
        } catch (queueError) {
          setSaleError(
            queueError.message || "Sale could not be saved offline.",
          );

          return;
        }
      }

      // Never fail silently: keep the confirmation open and show why
      // (out of stock, subscription ended, …) so the cashier can act.
      setSaleError(error.message || "Sale could not be completed.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      {queuedMessage && (
        <div className="flex items-start justify-between gap-3 rounded-md border border-warning/40 bg-warning-background px-4 py-3">
          <p className="text-sm text-warning">{queuedMessage}</p>

          <button
            type="button"
            onClick={() => setQueuedMessage("")}
            aria-label="Dismiss"
            className="px-1 text-warning"
          >
            ✕
          </button>
        </div>
      )}

      <CustomerSelector
        value={selectedCustomer}
        onChange={setSelectedCustomer}
      />

      <div>
        <ProductSearch search={search} onSearch={setSearch} />

        <ProductResults
          search={search}
          products={products}
          onAdd={addProduct}
        />
      </div>

      <SaleCart
        cart={cart}
        onUpdateQuantity={updateQuantity}
        onUpdateUnit={updateUnit}
        onRemove={removeProduct}
      />

      <div>
        <label className="text-sm font-medium">Discount</label>

        <input
          type="number"
          value={discount}
          onChange={(e) => setDiscount(e.target.value)}
          placeholder="Enter discount amount"
          className="
mt-2
w-full
rounded-md
border
px-3
py-2
"
        />
      </div>

      <div>
        <label className="text-sm font-medium">Tax rate (%)</label>

        <input
          type="number"
          min="0"
          max="100"
          step="0.01"
          value={taxRate}
          onChange={(e) => setTaxRate(parseTaxRate(e.target.value))}
          placeholder="Enter tax rate %"
          className="
mt-2
w-full
rounded-md
border
px-3
py-2
"
        />
      </div>

      <PaymentSelector
        value={paymentType}
        onChange={setPaymentType}
        total={total}
        receivedAmount={receivedAmount}
        setReceivedAmount={setReceivedAmount}
        remainingAmount={remaining}
        paymentMethod={paymentMethod}
        setPaymentMethod={setPaymentMethod}
      />

      <SaleSummary
        subtotal={subtotal}
        discount={discountAmount}
        tax={taxAmount}
        total={total}
        paymentType={paymentType}
        receivedAmount={receivedAmount}
        remainingAmount={remaining}
        onComplete={() => {
          setSaleError("");

          setConfirmOpen(true);
        }}
      />
      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Complete Sale"
        description="Please confirm this order before creating the receipt."
        footer={
          <>
            <button
              type="button"
              onClick={() => setConfirmOpen(false)}
              className="
        rounded-md
        border
        border-border
        px-4
        py-2
        text-sm
        "
            >
              Cancel
            </button>

            {saleError && (
              <p className="w-full rounded-md border border-red-200 bg-red-50 px-3 py-2 text-left text-sm text-red-700">
                {saleError}
              </p>
            )}

            <button
              type="button"
              onClick={handleConfirmSale}
              disabled={saving || cart.length === 0}
              className="
        rounded-md
        bg-primary
        px-4
        py-2
        text-sm
        text-primary-foreground
        "
            >
              {saving ? "Creating..." : "Confirm Sale"}
            </button>
          </>
        }
      >
        <div className="space-y-5">
          {/* Customer Information */}

          <div
            className="
      rounded-lg
      bg-surface-muted
      p-4
      space-y-2
      "
          >
            <h3 className="font-semibold">Customer</h3>

            <SummaryRow
              label="Name"
              value={selectedCustomer?.name || "Walk-in Customer"}
            />

            {selectedCustomer?.phone && (
              <SummaryRow label="Phone" value={selectedCustomer.phone} />
            )}

            {selectedCustomer?.openingBalance && (
              <SummaryRow
                label="Previous Khata"
                value={`Rs ${selectedCustomer.openingBalance}`}
              />
            )}
          </div>

          {/* Sale Information */}

          <div
            className="
      rounded-lg
      border
      border-border
      p-4
      space-y-2
      "
          >
            <h3 className="font-semibold">Sale Summary</h3>

            <SummaryRow label="Items" value={`${cart.length} items`} />

            <SummaryRow label="Subtotal" value={`Rs ${subtotal}`} />

            <SummaryRow label="Discount" value={`Rs ${discountAmount}`} />

            <SummaryRow label="Tax" value={`Rs ${taxAmount}`} />

            <SummaryRow label="Final Total" value={`Rs ${total}`} bold />
          </div>

          {/* Payment Information */}

          <div
            className="
      rounded-lg
      border
      border-border
      p-4
      space-y-2
      "
          >
            <h3 className="font-semibold">Payment</h3>

            <SummaryRow label="Payment Type" value={paymentType} />

            <SummaryRow label="Payment Method" value={paymentMethod} />

            {paymentType === "PARTIAL" && (
              <>
                <SummaryRow
                  label="Received"
                  value={`Rs ${receivedAmount || 0}`}
                />

                <SummaryRow
                  label="Remaining Khata"
                  value={`Rs ${remaining}`}
                  bold
                />
              </>
            )}

            {paymentType === "PAID" && selectedCustomer && (
              <SummaryRow label="Customer Balance" value="No new due" />
            )}
          </div>
        </div>
      </Modal>
    </div>
  );
}

function SummaryRow({ label, value, bold = false }) {
  return (
    <div className="flex justify-between">
      <span className="text-sm text-text-secondary">{label}</span>

      <span className={bold ? "font-bold" : "font-medium"}>{value}</span>
    </div>
  );
}
