import prisma from "@/lib/db/prisma";

import { normalizePhone, validateCustomerInput } from "./customer-validation";
import { getCustomerNetKhata } from "./customer-balance";

async function assertPhoneAvailable({ tenantId, phone, excludeId }) {
  if (!phone) return;
  const wanted = normalizePhone(phone);
  const rows = await prisma.customer.findMany({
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
      `Phone ${phone} already belongs to customer "${existing.name}"`,
    );
  }
}

export async function createCustomer({
  tenantId,
  name,
  phone,
  email,
  openingBalance = 0,
}) {
  validateCustomerInput({
    name,
    phone,
    email,
    openingBalance,
  });

  await assertPhoneAvailable({ tenantId, phone });

  const customer = await prisma.customer.create({
    data: {
      tenantId,

      name,

      phone,

      email,

      openingBalance: Number(openingBalance),
    },
  });

  return customer;
}

export async function getCustomers(tenantId) {
  return await prisma.customer.findMany({
    where: {
      tenantId,
      deletedAt: null,
    },

    orderBy: {
      createdAt: "desc",
    },
  });
}

export async function getCustomerById({ tenantId, customerId }) {
  const customer = await prisma.customer.findFirst({
    where: {
      id: customerId,
      tenantId,
      deletedAt: null,
    },
  });

  if (!customer) {
    throw new Error("Customer not found");
  }

  return customer;
}
export async function updateCustomer({
  tenantId,
  customerId,
  name,
  phone,
  email,
}) {
  validateCustomerInput({
    name,
    phone,
    email,
  });

  await assertPhoneAvailable({ tenantId, phone, excludeId: customerId });

  const customer = await prisma.customer.updateMany({
    where: {
      id: customerId,
      tenantId,
      deletedAt: null,
    },

    data: {
      name,
      phone,
      email,
    },
  });

  if (customer.count === 0) {
    throw new Error("Customer not found");
  }

  return await getCustomerById({
    tenantId,
    customerId,
  });
}

export async function deleteCustomer({ tenantId, customerId }) {
  // LOW #36: never silently delete a customer who still owes money.
  const existing = await prisma.customer.findFirst({
    where: { id: customerId, tenantId, deletedAt: null },
    select: { id: true, name: true },
  });
  if (!existing) {
    throw new Error("Customer not found");
  }

  const { netKhata } = await getCustomerNetKhata(tenantId, customerId);
  if (netKhata > 0.005) {
    throw new Error(
      `Cannot delete "${existing.name}" — khata balance Rs ${netKhata.toFixed(2)} is still due. Collect or settle it first.`,
    );
  }

  const customer = await prisma.customer.updateMany({
    where: {
      id: customerId,
      tenantId,
      deletedAt: null,
    },

    data: {
      deletedAt: new Date(),
    },
  });

  if (customer.count === 0) {
    throw new Error("Customer not found");
  }

  return true;
}
