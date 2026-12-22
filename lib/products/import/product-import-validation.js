// MEDIUM #20: every numeric field must be finite and non-negative
// before it reaches the database (NaN/negative previously passed
// validation and failed later with raw DB errors).
export function validateImportedProduct(product) {
  const errors = [];

  if (!product.name?.trim()) errors.push("Product name is required");
  if (!product.category?.trim()) errors.push("Category is required");
  if (!product.unit?.trim()) errors.push("Unit is required");

  const check = (label, value, required) => {
    if (value === null || value === undefined || value === "") {
      if (required) errors.push(`${label} is required`);
      return;
    }
    const num = Number(value);
    if (!Number.isFinite(num) || num < 0) {
      errors.push(`${label} must be a number of 0 or more`);
    }
  };

  check("Sale price", product.salePrice, true);
  check("Purchase price", product.purchasePrice, false);
  check("Minimum stock", product.minimumStock, false);

  return errors;
}
