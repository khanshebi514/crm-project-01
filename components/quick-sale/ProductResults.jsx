"use client";

export default function ProductResults({ products = [], onAdd, search }) {
  if (!search || !products.length) return null;

  return (
    <div
      className="
mt-3
flex
gap-2
overflow-x-auto
pb-2
"
    >
      {products.map((product) => {
        const outOfStock =
          product.trackStock &&
          typeof product.stock === "number" &&
          product.stock <= 0;

        return (
          <button
            key={product.id}
            onClick={() => onAdd(product)}
            disabled={outOfStock}
            className="
min-h-[52px]
min-w-[150px]
rounded-md
border
border-border
px-3
py-3
text-left
hover:border-primary
disabled:cursor-not-allowed
disabled:opacity-50
"
          >
            <p
              className="
text-sm
font-medium
"
            >
              {product.name}
            </p>

            <p
              className="
text-xs
text-text-secondary
"
            >
              Rs {product.salePrice}
            </p>

            {product.trackStock && typeof product.stock === "number" && (
              <p
                className="
text-xs
font-medium
"
              >
                {outOfStock ? (
                  <span className="text-red-600">Out of stock</span>
                ) : (
                  <span className="text-green-600">
                    Stock: {product.stock}
                  </span>
                )}
              </p>
            )}
          </button>
        );
      })}
    </div>
  );
}
