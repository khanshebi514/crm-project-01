import prisma from "@/lib/db/prisma";

import { validateSupplierInput } from "./supplier-validation";
import { normalizePhone } from "../customers/customer-validation";

async function assertSupplierPhoneAvailable({ tenantId, phone, excludeId }) {
  if (!phone) return;
  const wanted = normalizePhone(phone);
  const rows = await prisma.supplier.findMany({
    where: {
      tenantId,
      deletedAt: null,
      phone: { not: null },
      ...(excludeId ? { id: { not: excludeId } } : {}),
    },
    select: { phone: true, name: true },
  });
  const existing = rows.find((row) => normalizePhone(row.phone) === wanted);
  if (existing) {
    throw new Error(
      `Phone ${phone} already belongs to supplier "${existing.name}"`,
    );
  }
}

export async function createSupplier({
  tenantId,
  name,
  phone,
  email,
  openingBalance = 0,
}) {
  validateSupplierInput({
    name,
    phone,
    email,
    openingBalance,
  });

  await assertSupplierPhoneAvailable({ tenantId, phone });

  const supplier = await prisma.supplier.create({
    data: {
      tenantId,

      name,

      phone,

      email,

      openingBalance: Number(openingBalance),
    },
  });

  return supplier;
}

export async function getSuppliers(tenantId) {
  return await prisma.supplier.findMany({
    where: {
      tenantId,
      deletedAt: null,
    },

    orderBy: {
      createdAt: "desc",
    },
  });
}

export async function getSupplierById({ tenantId, supplierId }) {
  const supplier = await prisma.supplier.findFirst({
    where: {
      id: supplierId,
      tenantId,
      deletedAt: null,
    },
  });

  if (!supplier) {
    throw new Error("Supplier not found");
  }

  return supplier;
}

export async function updateSupplier({
  tenantId,
  supplierId,
  name,
  phone,
  email,
  isActive,
}) {
  validateSupplierInput({
    name,
    phone,
    email,
  });

  await assertSupplierPhoneAvailable({
    tenantId,
    phone,
    excludeId: supplierId,
  });

  const data = {
    name,

    phone,

    email,
  };

  if (typeof isActive === "boolean") {
    data.isActive = isActive;
  }

  const supplier = await prisma.supplier.updateMany({
    where: {
      id: supplierId,
      tenantId,
      deletedAt: null,
    },

    data,
  });

  if (supplier.count === 0) {
    throw new Error("Supplier not found");
  }

  return await getSupplierById({
    tenantId,
    supplierId,
  });
}

export async function deleteSupplier({ tenantId, supplierId }) {
  const supplier = await prisma.supplier.updateMany({
    where: {
      id: supplierId,
      tenantId,
      deletedAt: null,
    },

    data: {
      deletedAt: new Date(),
    },
  });

  if (supplier.count === 0) {
    throw new Error("Supplier not found");
  }

  return true;
}
