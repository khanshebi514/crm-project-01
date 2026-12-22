import prisma from "@/lib/db/prisma";

import { getCustomerNetKhataMap } from "./customer-balance";

// Customer Excel/CSV export.
//
// The balances here used to be computed inline with their own sums, and
// they disagreed with the khata book in three ways:
//   1. every sale was counted, including CANCELED/REFUNDED ones that
//      never create a due;
//   2. every payment was counted, including REFUNDED/PENDING ones;
//   3. sale-time and allocated payments were missed entirely — those
//      Payment rows carry saleId (customerId is null), so the
//      Customer.payments relation never sees them.
//
// Totals now come from getCustomerNetKhataMap — the one definition of a
// customer's net khata, also used by the customer detail page — so an
// exported balance always equals the Net Khata shown in the app and the
// ledger's final running balance:
//   netKhata = openingBalance + valid sales - (paid on those sales +
//   direct khata payments), valid = status not CANCELED/REFUNDED,
//   direct payments = COMPLETED payments with customerId set.

const EXCLUDED_SALE_STATUSES = ["CANCELED", "REFUNDED"];

export async function getCustomersForExport(tenantId) {
  const customers = await prisma.customer.findMany({
    where: {
      tenantId,

      deletedAt: null,
    },

    select: {
      id: true,

      name: true,

      phone: true,

      email: true,

      openingBalance: true,

      isActive: true,

      createdAt: true,

      updatedAt: true,
    },

    orderBy: {
      createdAt: "desc",
    },
  });

  if (!customers.length) {
    return [];
  }

  const customerIds = customers.map((customer) => customer.id);

  // The one khata definition — totals and balances per customer.
  const khataMap = await getCustomerNetKhataMap(tenantId, customerIds);

  // Last activity from the same sets that feed the totals: valid sales
  // and COMPLETED payments belonging to the customer (direct khata
  // payments, or payments made on / allocated to one of their sales).
  const validSales = await prisma.sale.findMany({
    where: {
      tenantId,

      customerId: { in: customerIds },

      status: { notIn: EXCLUDED_SALE_STATUSES },
    },

    select: {
      customerId: true,

      createdAt: true,
    },
  });

  const completedPayments = await prisma.payment.findMany({
    where: {
      tenantId,

      status: "COMPLETED",

      OR: [
        { customerId: { in: customerIds } },

        { sale: { customerId: { in: customerIds } } },
      ],
    },

    select: {
      customerId: true,

      createdAt: true,

      sale: {
        select: {
          customerId: true,
        },
      },
    },
  });

  const lastActivityByCustomer = new Map();

  const noteActivity = (customerId, date) => {
    if (!customerId || !date) {
      return;
    }

    const previous = lastActivityByCustomer.get(customerId);

    if (!previous || new Date(date) > new Date(previous)) {
      lastActivityByCustomer.set(customerId, date);
    }
  };

  for (const customer of customers) {
    noteActivity(customer.id, customer.updatedAt);
  }

  for (const sale of validSales) {
    noteActivity(sale.customerId, sale.createdAt);
  }

  for (const payment of completedPayments) {
    noteActivity(payment.customerId ?? payment.sale?.customerId, payment.createdAt);
  }

  return customers.map((customer) => {
    const khata = khataMap.get(customer.id) ?? {
      previousKhata: Number(customer.openingBalance),

      totalSales: 0,

      totalPaid: 0,

      netKhata: Number(customer.openingBalance),
    };

    return {
      name: customer.name,

      phone: customer.phone || "",

      email: customer.email || "",

      openingBalance: Number(customer.openingBalance),

      totalSales: khata.totalSales,

      totalPaid: khata.totalPaid,

      currentBalance: khata.netKhata,

      lastActivity: lastActivityByCustomer.get(customer.id) ?? null,

      createdAt: customer.createdAt,

      status: customer.isActive ? "Active" : "Inactive",
    };
  });
}
