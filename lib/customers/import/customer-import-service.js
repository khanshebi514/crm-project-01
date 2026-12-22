import prisma from "@/lib/db/prisma";

import { validateCustomerInput } from "../customer-validation";
import { MAX_IMPORT_ROWS } from "@/lib/products/import/import-constants";
import { normalizePhone } from "@/lib/customers/customer-validation";

function normalizeName(name) {
  return String(name || "").trim().toLowerCase().replace(/\s+/g, " ");
}

// MEDIUM #21 fix (16 Dec 2026): phone-less rows are de-duplicated by
// normalized name (previously re-running an import duplicated every
// phone-less row), rows are capped, and all valid rows are created
// in one transaction instead of row-by-row writes.
export async function importCustomers({ tenantId, customers }) {
  const report = { created: 0, skipped: 0, errors: [] };

  if (customers.length > MAX_IMPORT_ROWS) {
    throw new Error(
      `File has ${customers.length} rows — the limit is ${MAX_IMPORT_ROWS} rows per import`,
    );
  }

  const existing = await prisma.customer.findMany({
    where: { tenantId, deletedAt: null },
    select: { phone: true, name: true },
  });

  const existingPhones = new Set(
    existing.map((x) => normalizePhone(x.phone)).filter(Boolean),
  );
  const existingNames = new Set(existing.map((x) => normalizeName(x.name)));
  const seenPhones = new Set();
  const seenNames = new Set();
  const toCreate = [];

  let rowNumber = 1;
  for (const item of customers) {
    rowNumber += 1;
    try {
      if (!item.name) throw new Error("Name is empty");

      validateCustomerInput({
        name: item.name,
        phone: item.phone,
        email: item.email,
        openingBalance: item.openingBalance ?? 0,
      });

      if (item.phone) {
        const normalized = normalizePhone(item.phone);
        if (existingPhones.has(normalized) || seenPhones.has(normalized)) {
          report.skipped += 1;
          report.errors.push({
            row: rowNumber,
            message: `Phone ${item.phone} already exists — skipped`,
          });
          continue;
        }
        seenPhones.add(normalized);
      } else {
        const key = normalizeName(item.name);
        if (existingNames.has(key) || seenNames.has(key)) {
          report.skipped += 1;
          report.errors.push({
            row: rowNumber,
            message: `"${item.name}" already exists (no phone to tell them apart) — skipped`,
          });
          continue;
        }
        seenNames.add(key);
      }

      toCreate.push({
        tenantId,
        name: item.name.trim(),
        phone: item.phone,
        email: item.email,
        openingBalance: Number(item.openingBalance ?? 0),
      });
    } catch (error) {
      report.skipped += 1;
      report.errors.push({ row: rowNumber, message: error.message });
    }
  }

  if (toCreate.length) {
    await prisma.$transaction(async (tx) => {
      await tx.customer.createMany({ data: toCreate });
    });
    report.created = toCreate.length;
  }

  return report;
}
