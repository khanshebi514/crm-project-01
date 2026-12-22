import { validatePaymentMethod } from "../payments/payment-validation.js";

// LOW #32 + #36/#42: finite numbers only, discount can never exceed
// the subtotal, and payment method must be a real enum value (an
// invalid string previously died as a cryptic Prisma error).
export function validateSaleInput({
  items,
  discount = 0,
  tax = 0,
  paidAmount = 0,
  paymentMethod,
}) {
  if (!Array.isArray(items) || items.length === 0) {
    throw new Error("Sale must contain at least one item");
  }

  let subtotal = 0;
  for (const item of items) {
    if (!item.productId) throw new Error("Product ID is required");

    const quantity = Number(item.quantity);
    if (!Number.isFinite(quantity) || quantity <= 0) {
      throw new Error("Invalid product quantity");
    }

    const unitPrice = Number(item.unitPrice);
    if (item.unitPrice === undefined || !Number.isFinite(unitPrice) || unitPrice < 0) {
      throw new Error("Invalid product price");
    }

    const lineDiscount = Number(item.discount ?? 0);
    if (!Number.isFinite(lineDiscount) || lineDiscount < 0 || lineDiscount > quantity * unitPrice) {
      throw new Error("Invalid item discount");
    }

    subtotal += quantity * unitPrice;
  }

  const discountValue = Number(discount);
  if (!Number.isFinite(discountValue) || discountValue < 0) {
    throw new Error("Discount cannot be negative");
  }
  if (discountValue > subtotal) {
    throw new Error("Discount cannot be more than the subtotal");
  }

  const taxValue = Number(tax);
  if (!Number.isFinite(taxValue) || taxValue < 0) {
    throw new Error("Tax cannot be negative");
  }

  const paidValue = Number(paidAmount);
  if (!Number.isFinite(paidValue) || paidValue < 0) {
    throw new Error("Paid amount cannot be negative");
  }

  if (paymentMethod !== undefined) validatePaymentMethod(paymentMethod);

  return true;
}
