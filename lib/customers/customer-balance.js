import prisma from "@/lib/db/prisma";

// The one definition of a customer's net khata, used by the customer
// detail page and by the sale-time customer search:
//
//   netKhata = openingBalance
//            + total of all valid sales
//            - (amounts paid on those sales + direct khata payments)
//
// CANCELED and REFUNDED sales never create dues, so they are excluded.

const EXCLUDED_SALE_STATUSES = ["CANCELED", "REFUNDED"];

export async function getCustomerNetKhataMap(tenantId, customerIds) {
  const result = new Map();

  if (!customerIds.length) {
    return result;
  }

  const customers = await prisma.customer.findMany({
    where: {
      id: { in: customerIds },
      tenantId,
    },

    select: {
      id: true,

      openingBalance: true,
    },
  });

  const saleTotals = await prisma.sale.groupBy({
    by: ["customerId"],

    where: {
      tenantId,
      customerId: { in: customerIds },
      status: { notIn: EXCLUDED_SALE_STATUSES },
    },

    _sum: {
      total: true,

      paidAmount: true,
    },
  });

  const paymentTotals = await prisma.payment.groupBy({
    by: ["customerId"],

    where: {
      tenantId,
      customerId: { in: customerIds },
      status: "COMPLETED",
    },

    _sum: {
      amount: true,
    },
  });

  const salesByCustomer = new Map(
    saleTotals.map((row) => [row.customerId, row._sum]),
  );

  const paymentsByCustomer = new Map(
    paymentTotals.map((row) => [row.customerId, Number(row._sum.amount ?? 0)]),
  );

  for (const customer of customers) {
    const sales = salesByCustomer.get(customer.id);

    const totalSales = Number(sales?.total ?? 0);

    const salePayments = Number(sales?.paidAmount ?? 0);

    const khataPayments = paymentsByCustomer.get(customer.id) ?? 0;

    result.set(customer.id, {
      previousKhata: Number(customer.openingBalance),

      totalSales,

      totalPaid: salePayments + khataPayments,

      netKhata:
        Number(customer.openingBalance) +
        totalSales -
        (salePayments + khataPayments),
    });
  }

  return result;
}

export async function getCustomerNetKhata(tenantId, customerId) {
  const map = await getCustomerNetKhataMap(tenantId, [customerId]);

  return (
    map.get(customerId) ?? {
      previousKhata: 0,

      totalSales: 0,

      totalPaid: 0,

      netKhata: 0,
    }
  );
}
