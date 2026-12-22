export function validateProductInput({
  name,
  salePrice,
  purchasePrice,
  minimumStock,
  productUnits = [],
}) {
  if (!name || !String(name).trim()) {
    throw new Error("Product name is required");
  }

  const check = (label, value) => {
    if (value === null || value === undefined || value === "") return;
    const num = Number(value);
    if (!Number.isFinite(num) || num < 0) {
      throw new Error(`${label} must be a number of 0 or more`);
    }
  };
  check("Sale price", salePrice);
  check("Purchase price", purchasePrice);
  check("Minimum stock", minimumStock);

  if (!productUnits || productUnits.length === 0) {
    throw new Error("At least one selling unit is required");
  }

  for (const item of productUnits) {
    if (!item.unitId) throw new Error("Unit is required");

    const conversion = Number(item.conversion);
    if (!Number.isFinite(conversion) || conversion <= 0) {
      throw new Error("Invalid unit conversion");
    }

    const selling = Number(item.sellingPrice);
    if (
      item.sellingPrice === undefined ||
      item.sellingPrice === "" ||
      !Number.isFinite(selling) ||
      selling < 0
    ) {
      throw new Error("Selling price is required");
    }

    check("Unit purchase price", item.purchasePrice);
  }

  return true;
}
