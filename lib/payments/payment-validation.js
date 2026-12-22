export const PAYMENT_METHODS = [
  "CASH",
  "CARD",
  "BANK_TRANSFER",
  "MOBILE_WALLET",
  "CREDIT",
  "OTHER",
];

export function validatePaymentMethod(method) {
  if (!PAYMENT_METHODS.includes(method)) {
    throw new Error(
      `Invalid payment method. Use one of: ${PAYMENT_METHODS.join(", ")}`,
    );
  }
  return method;
}

// LOW #36: reject NaN/Infinity/negative amounts here, not in the DB.
export function validatePaymentInput({ amount, method }) {
  const value = Number(amount);
  if (amount === null || amount === undefined || amount === "") {
    throw new Error("Payment amount is required");
  }
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error("Payment amount must be a number greater than zero");
  }
  if (method !== undefined) validatePaymentMethod(method);
  return Math.round(value * 100) / 100;
}
