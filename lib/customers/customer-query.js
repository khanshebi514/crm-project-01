import prisma from "@/lib/db/prisma";

import { getSessionCookie } from "@/lib/auth/cookies";
import { resolveSession } from "@/lib/auth/auth";
import { authorize } from "@/lib/security/authorize";
import { PERMISSIONS } from "@/lib/security/permissions";

export async function getCustomerByIdServer(id) {
  const token = await getSessionCookie();

  const session = await resolveSession(token);

  const context = await authorize({
    authenticatedUserId: session.user.id,

    activeTenantId: session.activeTenantId,

    permission: PERMISSIONS.CUSTOMER_VIEW,
  });

  const customer = await prisma.customer.findFirst({
    where: {
      id,

      tenantId: context.tenantId,

      deletedAt: null,
    },

    select: {
      id: true,

      name: true,

      phone: true,

      email: true,

      openingBalance: true,

      sales: {
        orderBy: {
          createdAt: "desc",
        },

        take: 50,

        select: {
          id: true,

          total: true,

          paidAmount: true,

          createdAt: true,

          status: true,

          payments: {
            select: {
              amount: true,
              createdAt: true,
            },
          },
        },
      },

      payments: {
        orderBy: {
          createdAt: "desc",
        },

        take: 50,

        select: {
          amount: true,
          createdAt: true,
          method: true,
        },
      },
    },
  });

  if (!customer) {
    throw new Error("Customer not found");
  }

  const totalSales = customer.sales.reduce(
    (sum, sale) => sum + Number(sale.total),
    0,
  );

  const salePayments = customer.sales.reduce(
    (sum, sale) => sum + Number(sale.paidAmount),
    0,
  );

  const khataPayments = customer.payments.reduce(
    (sum, payment) => sum + Number(payment.amount),
    0,
  );

  const totalPaid = salePayments + khataPayments;

  const netKhata = Number(customer.openingBalance) + totalSales - totalPaid;

  return {
    ...customer,

    financialSummary: {
      previousKhata: Number(customer.openingBalance),

      totalSales,

      totalPaid,

      netKhata,
    },
  };
}
