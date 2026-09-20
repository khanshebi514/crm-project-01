import prisma from "@/lib/db/prisma";

export async function getDashboardStats({ tenantId }) {
  const todayStart = new Date();

  todayStart.setHours(0, 0, 0, 0);

  const todayEnd = new Date();

  todayEnd.setHours(23, 59, 59, 999);

  // =========================
  // Today's Sales
  // =========================

  const todaySales = await prisma.sale.aggregate({
    where: {
      tenantId,

      createdAt: {
        gte: todayStart,
        lte: todayEnd,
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

      createdAt: {
        gte: todayStart,
        lte: todayEnd,
      },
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

        createdAt: {
          gte: todayStart,
          lte: todayEnd,
        },
      },
    },

    include: {
      product: true,

      sale: true,
    },
  });

  let todayProfit = 0;

  for (const item of saleItems) {
    const sellingPrice = Number(item.unitPrice || 0);

    const purchasePrice = Number(item.product.purchasePrice || 0);

    const quantity = Number(item.quantity || 0);

    const discount = Number(item.discount || 0);

    const itemProfit = (sellingPrice - purchasePrice) * quantity - discount;

    todayProfit += itemProfit;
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
    },

    _sum: {
      total: true,
    },
  });

  const totalPaidFromSales = await prisma.sale.aggregate({
    where: {
      tenantId,
    },

    _sum: {
      paidAmount: true,
    },
  });

  const totalKhataPayments = await prisma.payment.aggregate({
    where: {
      tenantId,
    },

    _sum: {
      amount: true,
    },
  });

  const totalDue =
    Number(totalSales._sum.total || 0) -
    Number(totalPaidFromSales._sum.paidAmount || 0) -
    Number(totalKhataPayments._sum.amount || 0);

  return {
    todaySales: Number(todaySales._sum.total || 0),

    todayReceived: Number(todayPayments._sum.amount || 0),

    todayProfit: Number(todayProfit.toFixed(2)),

    totalDue: Number(totalDue.toFixed(2)),
  };
}
