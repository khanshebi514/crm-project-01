import prisma from "@/lib/db/prisma";

import {
  DEFAULT_SHOP_TIMEZONE,
  localDateKey,
  localDayRange,
  resolveTimeZone,
} from "@/lib/dates/timezone";

const EXCLUDED_STATUSES = ["CANCELED", "REFUNDED"];

export async function getSalesReport(
  tenantId,
  days = 30,
  timeZone = DEFAULT_SHOP_TIMEZONE,
) {
  const rangeDays = [7, 30, 90].includes(Number(days)) ? Number(days) : 30;

  // Daily buckets are the SHOP's local calendar days, not UTC days.
  //
  // The old code mixed the two: the window started at server-local
  // midnight, the zero-filled labels came from that instant's UTC date
  // (toISOString), and each sale was bucketed by its UTC date. On a UTC
  // server a sale at 02:00 PKT landed on the previous day's bar; on a
  // PKT server every label was additionally shifted a day back. Either
  // way the chart a shop owner reads did not match their own days.
  const zone = resolveTimeZone(timeZone);

  const { from, to, dates } = localDayRange(rangeDays, zone);

  const saleWhere = {
    tenantId,
    status: { notIn: EXCLUDED_STATUSES },
    soldAt: { gte: from, lt: to },
  };

  const totals = await prisma.sale.aggregate({
    where: saleWhere,

    _sum: {
      total: true,

      paidAmount: true,

      dueAmount: true,
    },

    _count: true,
  });

  const sales = await prisma.sale.findMany({
    where: saleWhere,

    select: {
      soldAt: true,

      total: true,

      customerId: true,
    },

    orderBy: {
      soldAt: "asc",
    },
  });

  // Daily revenue buckets for every day in the range (zero-filled),
  // keyed by the shop-local calendar date.
  const dailyMap = new Map(dates.map((date) => [date, 0]));

  const customerTotals = new Map();

  for (const sale of sales) {
    const key = localDateKey(sale.soldAt, zone);

    if (dailyMap.has(key)) {
      dailyMap.set(key, dailyMap.get(key) + Number(sale.total));
    }

    if (sale.customerId) {
      customerTotals.set(
        sale.customerId,
        (customerTotals.get(sale.customerId) ?? 0) + Number(sale.total),
      );
    }
  }

  const daily = [...dailyMap.entries()].map(([date, total]) => ({
    date,
    total,
  }));

  // Top products by revenue in the range.
  // LOW #34: top products use the same soldAt window as the totals
  // (item createdAt could fall in a different bucket than its sale).
  const items = await prisma.saleItem.findMany({
    where: {
      tenantId,
      sale: {
        tenantId,
        status: { notIn: EXCLUDED_STATUSES },
        soldAt: { gte: from, lt: to },
      },
    },

    select: {
      productId: true,

      quantity: true,

      lineTotal: true,
    },
  });

  const productTotals = new Map();

  for (const item of items) {
    const entry = productTotals.get(item.productId) ?? {
      quantity: 0,
      revenue: 0,
    };

    entry.quantity += Number(item.quantity);

    entry.revenue += Number(item.lineTotal);

    productTotals.set(item.productId, entry);
  }

  const productIds = [...productTotals.keys()];

  const products = productIds.length
    ? await prisma.product.findMany({
        where: {
          id: { in: productIds },
        },

        select: {
          id: true,

          name: true,
        },
      })
    : [];

  const productNames = new Map(products.map((p) => [p.id, p.name]));

  const topProducts = [...productTotals.entries()]
    .map(([productId, entry]) => ({
      productId,

      name: productNames.get(productId) ?? "Unknown product",

      quantity: entry.quantity,

      revenue: entry.revenue,
    }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 10);

  // Top customers by revenue in the range.
  const customerIds = [...customerTotals.keys()];

  const customers = customerIds.length
    ? await prisma.customer.findMany({
        where: {
          id: { in: customerIds },
        },

        select: {
          id: true,

          name: true,
        },
      })
    : [];

  const customerNames = new Map(customers.map((c) => [c.id, c.name]));

  const topCustomers = [...customerTotals.entries()]
    .map(([customerId, revenue]) => ({
      customerId,

      name: customerNames.get(customerId) ?? "Unknown customer",

      revenue,
    }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 10);

  return {
    days: rangeDays,

    from,

    to,

    totalSales: totals._count,

    totalRevenue: Number(totals._sum.total ?? 0),

    totalCollected: Number(totals._sum.paidAmount ?? 0),

    totalDue: Number(totals._sum.dueAmount ?? 0),

    daily,

    topProducts,

    topCustomers,
  };
}
