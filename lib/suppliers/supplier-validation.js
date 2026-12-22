import { isValidPhone } from "../customers/customer-validation";

export function validateSupplierInput({
  name,
  phone,
  email,
  openingBalance = 0,
}) {
  if (!name || !String(name).trim()) {
    throw new Error("Supplier name is required");
  }

  const balance = Number(openingBalance);
  if (!Number.isFinite(balance) || balance < 0) {
    throw new Error("Opening balance must be a number of 0 or more");
  }

  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email).trim())) {
    throw new Error("Invalid email address");
  }

  if (!isValidPhone(phone)) {
    throw new Error("Invalid phone number");
  }

  return true;
}
