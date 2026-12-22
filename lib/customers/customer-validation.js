// Canonical phone for duplicate checks: +92 300… and 0300… are the
// same subscriber.
export function normalizePhone(phone) {
  if (!phone) return null;
  let cleaned = String(phone).replace(/[\s()-]/g, "");
  if (cleaned.startsWith("+92")) cleaned = "0" + cleaned.slice(3);
  else if (cleaned.startsWith("92") && cleaned.length === 12)
    cleaned = "0" + cleaned.slice(2);
  return cleaned;
}

export function isValidPhone(phone) {
  if (!phone) return true;
  const cleaned = String(phone).replace(/[\s()-]/g, "");
  return /^\+?\d{7,15}$/.test(cleaned);
}

export function validateCustomerInput({
  name,
  phone,
  email,
  openingBalance = 0,
}) {
  if (!name || !String(name).trim()) {
    throw new Error("Customer name is required");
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
