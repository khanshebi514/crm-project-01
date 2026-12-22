import prisma from "@/lib/db/prisma";
import { validatePaymentInput } from "./payment-validation";

// Records a payment received from a customer and allocates it to their
// oldest unpaid sales first (FIFO), so every sale's paid/due amounts and
// status stay correct — receipts and the sales list then agree with the
// customer's khata. Anything left over is kept as an unallocated customer
// payment (advance). Allocated shares are stored as payments linked to
// each sale (the same shape sale-time payments use), which keeps the
// khata formula counting every rupee exactly once.
export async function createCustomerPayment({
  tenantId,

  customerId,

  amount,

  method,

  notes,
}) {
  // Self-validate even if a caller forgets (LOW #36).
  const totalAmount = validatePaymentInput({ amount, method });

  // MEDIUM #12: Serializable isolation + conditional sale updates
  // below stop two simultaneous khata payments over-allocating the
  // same sale. A conflict surfaces as a retryable error, never a
  // silently doubled allocation.
  return await prisma.$transaction(
    async (tx) => {
    const customer = await tx.customer.findFirst({
      where: {
        id: customerId,
        tenantId,
        deletedAt: null,
      },
    });

    if (!customer) {
      throw new Error("Customer not found");
    }

    let remaining = totalAmount;

    const allocations = [];

    const openSales = await tx.sale.findMany({
      where: {
        tenantId,

        customerId,

        dueAmount: {
          gt: 0,
        },

        status: {
          in: ["UNPAID", "PARTIALLY_PAID"],
        },
      },

      orderBy: {
        soldAt: "asc",
      },
    });

    for (const sale of openSales) {
      if (remaining <= 0) {
        break;
      }

      const applied = Math.round(Math.min(Number(sale.dueAmount), remaining) * 100) / 100;

      const newPaid = Number(sale.paidAmount) + applied;

      const newDue = Math.max(Number(sale.total) - newPaid, 0);

      const claimed = await tx.sale.updateMany({
        where: {
          id: sale.id,
          tenantId,
          paidAmount: sale.paidAmount,
          dueAmount: sale.dueAmount,
        },
        data: {
          paidAmount: newPaid,
          dueAmount: newDue,
          status: newDue <= 0 ? "COMPLETED" : "PARTIALLY_PAID",
        },
      });

      if (claimed.count !== 1) {
        throw new Error(
          "This khata changed at the same moment — please retry the payment",
        );
      }

      const payment = await tx.payment.create({
        data: {
          tenantId,

          saleId: sale.id,

          amount: applied,

          method,

          notes: notes ?? null,

          status: "COMPLETED",

          paidAt: new Date(),
        },
      });

      allocations.push({
        saleId: sale.id,

        saleNumber: sale.saleNumber,

        amount: applied,

        paymentId: payment.id,
      });

      remaining = Math.round((remaining - applied) * 100) / 100;
    }

    let advancePayment = null;

    if (remaining > 0) {
      advancePayment = await tx.payment.create({
        data: {
          tenantId,

          customerId,

          amount: remaining,

          method,

          notes: notes ?? null,

          status: "COMPLETED",

          paidAt: new Date(),
        },
      });
    }

    return {
      amount: totalAmount,

      allocated: totalAmount - remaining,

      advance: remaining,

      allocations,

      payment: advancePayment,
    };
    },
    { isolationLevel: "Serializable" },
  );
}

export async function getCustomerPayments({
  tenantId,

  customerId,
}) {
  return await prisma.payment.findMany({
    where: {
      tenantId,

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
      createdAt: "desc",
    },
  });
}
