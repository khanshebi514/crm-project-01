"use client";

export default function SaleCart({
  cart = [],
  onUpdateQuantity,
  onUpdateUnit,
  onRemove,
}) {
  const total = cart.reduce(
    (sum, item) => sum + item.salePrice * item.quantity,
    0,
  );

  return (
    <section>
      <h3
        className="
        text-sm
        font-semibold
        text-text-primary
      "
      >
        Cart
      </h3>

      <div
        className="
          mt-4
          max-h-[400px]
          space-y-3
          overflow-y-auto
          pr-2
        "
      >
        {cart.length === 0 && (
          <div
            className="
              rounded-lg
              border
              border-border
              bg-surface-secondary
              p-4
              text-sm
              text-text-secondary
            "
          >
            No products added yet.
          </div>
        )}

        {cart.map((item) => {
          const stockInUnit =
            item.trackStock && typeof item.stock === "number"
              ? item.stock / (item.conversion || 1)
              : null;

          return (
            <div
              key={item.lineKey}
              className="
              rounded-lg
              border
              border-border
              p-4
            "
            >
              <div
                className="
                flex
                items-center
                justify-between
              "
              >
                <div>
                  <p
                    className="
                  font-medium
                  text-text-primary
                "
                  >
                    {item.name}
                  </p>

                  <p
                    className="
                  text-sm
                  text-text-secondary
                "
                  >
                    Rs {item.salePrice}
                    {item.shortCode ? ` / ${item.shortCode}` : ""}
                    {stockInUnit !== null &&
                      ` · Stock ${Math.floor(stockInUnit * 100) / 100} ${item.shortCode || ""}`}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onRemove(item.lineKey)}
                  className="
                  min-h-[40px]
                  px-2
                  py-1
                  text-sm
                  text-danger
                "
                >
                  Remove
                </button>
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-3">
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={item.quantity}
                  onChange={(e) => {
                    const value = Number(e.target.value);

                    onUpdateQuantity(item.lineKey, value);
                  }}
                  className="
w-24
rounded-md
border
px-2
py-2
text-center
"
                />

                {item.units && item.units.length > 1 && (
                  <select
                    value={item.unitId ?? ""}
                    onChange={(e) => onUpdateUnit(item.lineKey, e.target.value)}
                    className="
max-w-full
rounded-md
border
px-2
py-2
text-sm
"
                  >
                    {item.units.map((unit) => (
                      <option key={unit.unitId ?? "base"} value={unit.unitId ?? ""}>
                        {unit.unitName} — Rs {unit.sellingPrice}
                      </option>
                    ))}
                  </select>
                )}

                {(!item.units || item.units.length <= 1) && item.unitName && (
                  <span className="text-sm text-text-secondary">
                    {item.unitName}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div
        className="
          mt-5
          flex
          justify-between
          border-t
          border-border
          pt-4
        "
      >
        <span
          className="
          font-medium
          text-text-primary
        "
        >
          Total
        </span>

        <span
          className="
          font-bold
          text-text-primary
        "
        >
          Rs {total}
        </span>
      </div>
    </section>
  );
}
