import { getCustomerByIdServer } from "./customer-query";

import prisma from "@/lib/db/prisma";

// The customer ledger (khata book). Entries are built from the FULL
// history — every valid sale as a debit and every completed payment as a
// credit (payments made at sale time, later khata payments, and amounts
// allocated to sales all count). CANCELED/REFUNDED sales and refunded
// payments are excluded, so the final running balance always equals the
// customer's Net Khata in their financial summary.
export async function getCustomerLedgerServer(customerId) {
  const customer = await getCustomerByIdServer(customerId);

  const tenantId = customer.tenantId;

  const sales = await prisma.sale.findMany({
    where: {
      tenantId,

      customerId,

      status: {
        notIn: ["CANCELED", "REFUNDED"],
      },
    },

    orderBy: {
      soldAt: "asc",
    },
  });

  const payments = await prisma.payment.findMany({
    where: {
      tenantId,

      status: "COMPLETED",

      OR: [
        {
          customerId,
        },

        {
          sale: {
            customerId,
          },
        },
      ],
    },

    orderBy: {
      createdAt: "asc",
    },
  });

  const ledger = [];

  sales.forEach((sale) => {
    ledger.push({
      id: sale.id,

      type: "SALE",

      date: sale.soldAt || sale.createdAt,

      amount: Number(sale.total),

      description: sale.saleNumber,
    });
  });

  payments.forEach((payment) => {
    ledger.push({
      id: payment.id,

      type: "PAYMENT",

      date: payment.paidAt || payment.createdAt,

      amount: Number(payment.amount),

      description: payment.method,
    });
  });

  ledger.sort((a, b) => {
    const diff = new Date(a.date) - new Date(b.date);

    if (diff !== 0) {
      return diff;
    }

    // A sale comes before a payment recorded at the same moment.
    return a.type === "SALE" ? -1 : 1;
  });

  let balance = customer.financialSummary.previousKhata;

  const finalLedger = ledger.map((entry) => {
    if (entry.type === "SALE") {
      balance += entry.amount;
    }

    if (entry.type === "PAYMENT") {
      balance -= entry.amount;
    }

    return {
      ...entry,

      balance,
    };
  });

  return {
    customer,

    ledger: finalLedger,
  };
}
