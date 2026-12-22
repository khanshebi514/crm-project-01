import prisma from "@/lib/db/prisma";

import { getSessionCookie } from "@/lib/auth/cookies";
import { resolveSession } from "@/lib/auth/auth";
import { authorize } from "@/lib/security/authorize";
import { PERMISSIONS } from "@/lib/security/permissions";

import { getCustomerNetKhata } from "@/lib/customers/customer-balance";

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

      tenantId: true,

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
          id: true,
          amount: true,
          createdAt: true,
          method: true,
          status: true,
          paidAt: true,
        },
      },
    },
  });

  if (!customer) {
    throw new Error("Customer not found");
  }

  // The payment history should also show payments that were allocated
  // to this customer's sales (they are stored linked to the sale, not to
  // the customer), merged with the direct khata payments.
  const salePayments = await prisma.payment.findMany({
    where: {
      tenantId: context.tenantId,

      sale: {
        customerId: customer.id,
      },
    },

    orderBy: {
      createdAt: "desc",
    },

    take: 50,

    select: {
      id: true,

      amount: true,

      createdAt: true,

      method: true,

      status: true,

      paidAt: true,
    },
  });

  const mergedPayments = [...customer.payments, ...salePayments]
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 50);

  // Totals come from full-history aggregates (not the display lists
  // above, which are capped at 50 rows) so the khata stays correct for
  // customers with long histories.
  const summary = await getCustomerNetKhata(context.tenantId, customer.id);

  return {
    ...customer,

    payments: mergedPayments,

    financialSummary: summary,
  };
}
