import prisma from "@/lib/db/prisma";

export const STOCK_IN_TYPES = [
  "OPENING_STOCK",
  "PURCHASE",
  "SALE_RETURN",
  "ADJUSTMENT_IN",
];

export const STOCK_OUT_TYPES = ["SALE", "PURCHASE_RETURN", "ADJUSTMENT_OUT"];

export function computeBalance(movements) {
  let balance = 0;

  for (const movement of movements) {
    const quantity = Number(movement.quantity);

    if (STOCK_IN_TYPES.includes(movement.type)) {
      balance += quantity;
    } else if (STOCK_OUT_TYPES.includes(movement.type)) {
      balance -= quantity;
    }
  }

  return balance;
}

export async function getStockBalances(tenantId) {
  const products = await prisma.product.findMany({
    where: {
      tenantId,
      deletedAt: null,
      // LOW #33: deactivated products are not inventory and must
      // not trigger low-stock alerts (same rule as POS search).
      isActive: true,
    },

    select: {
      id: true,

      name: true,

      sku: true,

      barcode: true,

      salePrice: true,

      purchasePrice: true,

      minimumStock: true,

      trackStock: true,

      isActive: true,

      baseUnit: {
        select: {
          shortCode: true,

          name: true,
        },
      },
    },

    orderBy: {
      name: "asc",
    },
  });

  const grouped = await prisma.stockMovement.groupBy({
    by: ["productId", "type"],

    where: {
      tenantId,
    },

    _sum: {
      quantity: true,
    },
  });

  const totals = new Map();

  for (const row of grouped) {
    const quantity = Number(row._sum.quantity ?? 0);

    const signed = STOCK_IN_TYPES.includes(row.type)
      ? quantity
      : STOCK_OUT_TYPES.includes(row.type)
        ? -quantity
        : 0;

    totals.set(row.productId, (totals.get(row.productId) ?? 0) + signed);
  }

  return products.map((product) => {
    const balance = totals.get(product.id) ?? 0;

    const minimumStock =
      product.minimumStock === null ? null : Number(product.minimumStock);

    const isLowStock =
      product.trackStock &&
      minimumStock !== null &&
      balance < minimumStock;

    return {
      ...product,

      // Balances are always in the product's base unit.
      baseUnitCode: product.baseUnit?.shortCode ?? null,

      salePrice: Number(product.salePrice),

      purchasePrice:
        product.purchasePrice === null ? null : Number(product.purchasePrice),

      minimumStock,

      balance,

      isLowStock,
    };
  });
}

export async function getBalancesForProducts(tenantId, productIds) {
  const balances = new Map(productIds.map((id) => [id, 0]));

  if (!productIds.length) {
    return balances;
  }

  const grouped = await prisma.stockMovement.groupBy({
    by: ["productId", "type"],

    where: {
      tenantId,
      productId: { in: productIds },
    },

    _sum: {
      quantity: true,
    },
  });

  for (const row of grouped) {
    const quantity = Number(row._sum.quantity ?? 0);

    const signed = STOCK_IN_TYPES.includes(row.type)
      ? quantity
      : STOCK_OUT_TYPES.includes(row.type)
        ? -quantity
        : 0;

    balances.set(row.productId, (balances.get(row.productId) ?? 0) + signed);
  }

  return balances;
}

export async function getProductBalance(tenantId, productId) {
  const movements = await prisma.stockMovement.findMany({
    where: {
      tenantId,
      productId,
    },

    select: {
      type: true,

      quantity: true,
    },
  });

  return computeBalance(movements);
}

export async function getLowStockProducts(tenantId) {
  const balances = await getStockBalances(tenantId);

  return balances.filter((product) => product.isLowStock);
}

export async function getRecentMovements(tenantId, limit = 50) {
  const movements = await prisma.stockMovement.findMany({
    where: {
      tenantId,
    },

    include: {
      product: {
        select: {
          name: true,
        },
      },
    },

    orderBy: {
      occurredAt: "desc",
    },

    take: limit,
  });

  return movements.map((movement) => ({
    ...movement,

    quantity: Number(movement.quantity),

    unitCost: movement.unitCost === null ? null : Number(movement.unitCost),
  }));
}

export async function adjustStock({
  tenantId,
  productId,
  direction,
  quantity,
  notes,
  reference,
}) {
  const qty = Number(quantity);

  if (!productId) {
    throw new Error("Product is required");
  }

  if (!Number.isFinite(qty) || qty <= 0) {
    throw new Error("Quantity must be greater than zero");
  }

  if (!["IN", "OUT"].includes(direction)) {
    throw new Error("Invalid adjustment direction");
  }

  // MEDIUM #19: balance check + movement write in one Serializable
  // transaction, rechecked inside — two simultaneous adjustments
  // (or an adjustment racing a sale) cannot both pass the guard.
  const movement = await prisma.$transaction(
    async (tx) => {
      const product = await tx.product.findFirst({
        where: { id: productId, tenantId, deletedAt: null, isActive: true },
      });

      if (!product) {
        throw new Error("Product not found");
      }

      if (direction === "OUT") {
        const movements = await tx.stockMovement.findMany({
          where: { tenantId, productId },
          select: { type: true, quantity: true },
        });
        const balance = computeBalance(movements);

        if (qty > balance) {
          throw new Error(
            `Cannot remove ${qty} units of "${product.name}" — only ${balance} in stock`,
          );
        }
      }

      return tx.stockMovement.create({
        data: {
          tenantId,
          productId,
          type: direction === "IN" ? "ADJUSTMENT_IN" : "ADJUSTMENT_OUT",
          quantity: qty,
          notes: notes || null,
          reference: reference || null,
        },
      });
    },
    { isolationLevel: "Serializable" },
  );

  return {
    ...movement,
    quantity: Number(movement.quantity),
    unitCost: movement.unitCost === null ? null : Number(movement.unitCost),
  };
}
