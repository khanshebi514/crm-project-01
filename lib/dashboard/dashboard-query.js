import prisma from "@/lib/db/prisma";
import { localDayRange } from "@/lib/dates/timezone";

export async function getDashboardStats({ tenantId }) {
  // LOW #34: "today" is the shop-local calendar day (Asia/Karachi,
  // same as reports) and sales are bucketed by soldAt everywhere —
  // not server-local createdAt.
  const { from: todayStart, to: todayEnd } = localDayRange(1, "Asia/Karachi");

  // =========================
  // Today's Sales
  // =========================

  const todaySales = await prisma.sale.aggregate({
    where: {
      tenantId,

      status: {
        notIn: ["CANCELED", "REFUNDED"],
      },

      soldAt: {
        gte: todayStart,
        lt: todayEnd,
      },
    },

    _sum: {
      total: true,
    },
  });

  // =========================
  // Today's Received Payments
  // =========================

  const todayPayments = await prisma.payment.aggregate({
    where: {
      tenantId,

      status: "COMPLETED",

      OR: [
        { paidAt: { gte: todayStart, lt: todayEnd } },
        {
          paidAt: null,
          createdAt: { gte: todayStart, lt: todayEnd },
        },
      ],
    },

    _sum: {
      amount: true,
    },
  });

  // =========================
  // Today's Profit Calculation
  // =========================

  const saleItems = await prisma.saleItem.findMany({
    where: {
      sale: {
        tenantId,

        status: {
          notIn: ["CANCELED", "REFUNDED"],
        },

        soldAt: {
          gte: todayStart,
          lt: todayEnd,
        },
      },
    },

    include: {
      product: true,

      sale: true,
    },
  });

  let todayProfit = 0;

  // Cost of one SOLD unit, per line.
  //
  // The old code mixed units: it subtracted Product.purchasePrice — the
  // cost of one BASE unit (e.g. one piece) — from the price of one SOLD
  // unit (e.g. one dozen), then multiplied by the sold quantity. A dozen
  // sold at Rs 1,200 whose pieces cost Rs 80 each was reported as
  // (1,200 - 80) x 1 = Rs 1,120 profit instead of 1,200 - (80 x 12) =
  // Rs 240. Every multi-unit sale overstated today's profit.
  //
  // Cost per sold unit, in order:
  //   1. ProductUnit.purchasePrice for the unit actually sold — that row
  //      stores the cost of one of that unit, like its sellingPrice;
  //   2. otherwise Product.purchasePrice (per base unit) x the line's
  //      stored conversion (base units per sold unit), which SaleItem
  //      already records at sale time.
  const productIds = [...new Set(saleItems.map((item) => item.productId))];

  const productUnits =
    productIds.length > 0
      ? await prisma.productUnit.findMany({
          where: {
            tenantId,

            productId: {
              in: productIds,
            },

            isActive: true,
          },

          select: {
            productId: true,

            unitId: true,

            purchasePrice: true,
          },
        })
      : [];

  const unitPurchasePriceByKey = new Map(
    productUnits.map((row) => [
      `${row.productId}:${row.unitId}`,
      row.purchasePrice,
    ]),
  );

  for (const item of saleItems) {
    const sellingPrice = Number(item.unitPrice || 0);

    const basePurchasePrice = Number(item.product.purchasePrice || 0);

    const quantity = Number(item.quantity || 0);

    const discount = Number(item.discount || 0);

    const conversion =
      Number(item.conversion || 1) > 0 ? Number(item.conversion) : 1;

    const unitPurchasePrice = item.unitId
      ? unitPurchasePriceByKey.get(`${item.productId}:${item.unitId}`)
      : undefined;

    // MEDIUM #18: the cost snapshot taken at sale time wins, so
    // editing a purchase price today never rewrites past profit.
    // Older lines without a snapshot fall back to current prices.
    const costPerSoldUnit =
      item.unitCost !== null && item.unitCost !== undefined
        ? Number(item.unitCost)
        : unitPurchasePrice !== undefined && unitPurchasePrice !== null
          ? Number(unitPurchasePrice)
          : basePurchasePrice * conversion;

    const itemProfit = (sellingPrice - costPerSoldUnit) * quantity - discount;

    todayProfit += itemProfit;
  }

  // MEDIUM #18: sale-level discounts reduce profit too (once per
  // sale, not once per line).
  const discountBySale = new Map();
  for (const item of saleItems) {
    discountBySale.set(item.saleId, Number(item.sale.discount || 0));
  }
  for (const saleDiscount of discountBySale.values()) {
    todayProfit -= saleDiscount;
  }

  // =========================
  // Total Shop Due Amount
  // =========================
  //
  // Total Sales
  // - Amount paid during sale
  // - Later khata payments
  //
  // =========================

  const totalSales = await prisma.sale.aggregate({
    where: {
      tenantId,

      status: {
        notIn: ["CANCELED", "REFUNDED"],
      },
    },

    _sum: {
      total: true,
    },
  });

  const totalPaidFromSales = await prisma.sale.aggregate({
    where: {
      tenantId,

      status: {
        notIn: ["CANCELED", "REFUNDED"],
      },
    },

    _sum: {
      paidAmount: true,
    },
  });

  // Only direct khata payments count here. Payments taken at sale time
  // are already included in totalPaidFromSales (sale.paidAmount) — and
  // after payment allocation, khata payments live on the sales too.
  // Counting every payment row here would subtract them twice.
  const totalKhataPayments = await prisma.payment.aggregate({
    where: {
      tenantId,

      status: "COMPLETED",

      customerId: {
        not: null,
      },
    },

    _sum: {
      amount: true,
    },
  });

  // MEDIUM #17: a customer's opening balance is money they already owed
  // before the first recorded sale, and the one khata definition
  // (lib/customers/customer-balance.js) counts it in every customer's
  // net khata — openingBalance + valid sales - (paid on sales + direct
  // khata payments). The dashboard left it out, so "Due Amount" was
  // short by exactly the sum of opening balances and disagreed with
  // the sum of the customer khatas. Only live (non-deleted) customers
  // count, matching the customer list / export scope; a deleted
  // customer's sales already survive here as walk-in sales (their
  // customerId is nulled on delete), and their opening balance no
  // longer belongs to any visible khata.
  const totalOpeningBalances = await prisma.customer.aggregate({
    where: {
      tenantId,

      deletedAt: null,
    },

    _sum: {
      openingBalance: true,
    },
  });

  const totalDue =
    Number(totalOpeningBalances._sum.openingBalance || 0) +
    Number(totalSales._sum.total || 0) -
    Number(totalPaidFromSales._sum.paidAmount || 0) -
    Number(totalKhataPayments._sum.amount || 0);

  const unpaidSales = await prisma.sale.aggregate({
    where: {
      tenantId,
      status: { in: ["UNPAID", "PARTIALLY_PAID"] },
      dueAmount: { gt: 0 },
    },
    _sum: { dueAmount: true },
    _count: true,
  });

  return {
    unpaidSalesCount: unpaidSales._count,
    unpaidSalesTotal: Number(unpaidSales._sum.dueAmount || 0),

    todaySales: Number(todaySales._sum.total || 0),

    todayReceived: Number(todayPayments._sum.amount || 0),

    todayProfit: Number(todayProfit.toFixed(2)),

    totalDue: Number(totalDue.toFixed(2)),
  };
}

// MEDIUM #26: real recent activity (sales, payments, stock moves)
// instead of hardcoded placeholder cards.
export async function getRecentActivity(tenantId, limit = 8) {
  const [sales, payments, movements] = await Promise.all([
    prisma.sale.findMany({
      where: { tenantId, status: { notIn: ["CANCELED", "REFUNDED"] } },
      orderBy: { soldAt: "desc" },
      take: limit,
      select: {
        id: true,
        saleNumber: true,
        total: true,
        soldAt: true,
        customer: { select: { name: true } },
      },
    }),
    prisma.payment.findMany({
      where: { tenantId, status: "COMPLETED" },
      orderBy: { createdAt: "desc" },
      take: limit,
      select: {
        id: true,
        amount: true,
        method: true,
        paidAt: true,
        createdAt: true,
        customer: { select: { name: true } },
      },
    }),
    prisma.stockMovement.findMany({
      where: { tenantId },
      orderBy: { occurredAt: "desc" },
      take: limit,
      select: {
        id: true,
        type: true,
        quantity: true,
        occurredAt: true,
        product: { select: { name: true } },
      },
    }),
  ]);

  const activities = [
    ...sales.map((sale) => ({
      id: `sale-${sale.id}`,
      title: `Sale ${sale.saleNumber}`,
      description: `${sale.customer?.name || "Walk-in"} — Rs ${Number(sale.total).toLocaleString("en-PK")}`,
      at: sale.soldAt,
      href: `/dashboard/sales/${sale.id}/receipt`,
    })),
    ...payments.map((payment) => ({
      id: `payment-${payment.id}`,
      title: "Payment received",
      description: `${payment.customer?.name || "Sale payment"} — Rs ${Number(payment.amount).toLocaleString("en-PK")} (${payment.method})`,
      at: payment.paidAt || payment.createdAt,
      href: "/dashboard/customers",
    })),
    ...movements.map((movement) => ({
      id: `stock-${movement.id}`,
      title: "Stock updated",
      description: `${movement.product?.name || "Product"} — ${movement.type.replaceAll("_", " ")} ${Number(movement.quantity)}`,
      at: movement.occurredAt,
      href: "/dashboard/inventory",
    })),
  ];

  return activities
    .sort((a, b) => new Date(b.at) - new Date(a.at))
    .slice(0, limit);
}
