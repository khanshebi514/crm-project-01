import prisma from "@/lib/db/prisma";

import { validateSaleInput } from "./sale-validation";

import { calculateSaleTotals } from "./sale-calculator";

import {
  STOCK_IN_TYPES,
  STOCK_OUT_TYPES,
} from "@/lib/inventory/stock-service";

function generateSaleNumber() {
  // Date.now() alone can repeat when two sales land in the same
  // millisecond; saleNumber is unique per tenant, so add a random suffix.
  return `SALE-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;
}

function determineSaleStatus({ total, paidAmount }) {
  if (paidAmount <= 0) {
    return "UNPAID";
  }

  if (paidAmount >= total) {
    return "COMPLETED";
  }

  return "PARTIALLY_PAID";
}

export async function createSale({
  tenantId,
  userId,
  customerId = null,

  items,

  discount = 0,
  tax = 0,

  paidAmount = 0,

  paymentMethod = "CASH",

  soldAt = null,
}) {
  // Offline sales sync later; keep the time the sale actually
  // happened (bounded so a bad clock cannot backdate a year).
  let soldAtDate = new Date();
  if (soldAt) {
    const parsed = new Date(soldAt);
    const now = Date.now();
    if (
      Number.isNaN(parsed.getTime()) ||
      parsed.getTime() > now + 5 * 60 * 1000 ||
      parsed.getTime() < now - 366 * 24 * 60 * 60 * 1000
    ) {
      throw new Error("Invalid sale date");
    }
    soldAtDate = parsed;
  }

  validateSaleInput({
    items,
    discount,
    tax,
    paidAmount,
    paymentMethod,
  });

  const baseTotals = calculateSaleTotals({
    cart: items.map((item) => ({
      salePrice: item.unitPrice,
      quantity: item.quantity,
    })),

    discount,

    taxRate: 0,

    receivedAmount: paidAmount,
  });

  // The client sends the tax as an amount (computed from its tax rate).
  // It must be added to the stored total — previously it was silently
  // dropped here, so the recorded sale total and due never matched what
  // the customer was actually charged on screen.
  const taxAmount = Number(tax) || 0;

  const totalWithTax =
    Math.max(baseTotals.subtotal - baseTotals.discount, 0) + taxAmount;

  const totals = {
    ...baseTotals,

    tax: taxAmount,

    total: totalWithTax,

    dueAmount: Math.max(totalWithTax - baseTotals.paidAmount, 0),
  };

  const status = determineSaleStatus({
    total: totals.total,
    paidAmount: totals.paidAmount,
  });

  return await prisma.$transaction(
    async (tx) => {
    // Resolve each line's selling unit from the server's own product-unit
    // data (never trust a client-sent conversion). Stock is always kept
    // in base units: base quantity = sold quantity × conversion.
    const resolvedItems = [];

    for (const item of items) {
      let conversion = 1;

      let unitName = null;

      let unitCost = null;

      if (item.unitId) {
        const productUnit = await tx.productUnit.findFirst({
          where: {
            tenantId,

            productId: item.productId,

            unitId: item.unitId,

            isActive: true,
          },

          include: {
            unit: true,
          },
        });

        if (productUnit) {
          conversion = Number(productUnit.conversion);

          // A unit row with a missing or non-positive conversion must
          // never silently fall back to 1 (MEDIUM #16): it would charge
          // the multi-unit price while deducting a single base unit.
          if (!Number.isFinite(conversion) || conversion <= 0) {
            throw new Error(
              "The selected unit has an invalid conversion. Please reselect the unit and try again.",
            );
          }

          unitName = productUnit.unit.shortCode;

          // Cost snapshot per sold unit (MEDIUM #18).
          unitCost =
            productUnit.purchasePrice !== null &&
            productUnit.purchasePrice !== undefined
              ? Number(productUnit.purchasePrice)
              : null;
        } else {
          // MEDIUM #16: a sent unitId that matches no ACTIVE product
          // unit (deleted, deactivated, or stale after an edit) used to
          // silently keep conversion 1 — a dozen charged at dozen price
          // while only 1 piece left stock, and the oversell guard
          // under-counted the request. Fail loudly instead; the sale
          // must not complete with the wrong stock deduction.
          throw new Error(
            "The selected unit is no longer available. Please reselect the unit and try again.",
          );
        }
      }

      resolvedItems.push({
        ...item,

        unitId: item.unitId ?? null,

        unitName,

        conversion,

        unitCost,

        baseQuantity: Number(item.quantity) * conversion,
      });
    }

    // Overselling guard: for products with stock tracking on, the total
    // requested quantity across all lines must not exceed the live balance
    // (stock in minus stock out, from stock movements).
    const requestedByProduct = new Map();

    for (const item of resolvedItems) {
      requestedByProduct.set(
        item.productId,
        (requestedByProduct.get(item.productId) ?? 0) + item.baseQuantity,
      );
    }

    const productIds = [...requestedByProduct.keys()];

    const products = await tx.product.findMany({
      where: {
        id: { in: productIds },
        tenantId,
        deletedAt: null,
      },

      select: {
        id: true,

        name: true,

        trackStock: true,

        purchasePrice: true,
      },
    });

    if (products.length !== productIds.length) {
      throw new Error("One or more products in this sale were not found");
    }

    const trackedIds = products
      .filter((product) => product.trackStock)
      .map((product) => product.id);

    if (trackedIds.length > 0) {
      const grouped = await tx.stockMovement.groupBy({
        by: ["productId", "type"],

        where: {
          tenantId,
          productId: { in: trackedIds },
        },

        _sum: {
          quantity: true,
        },
      });

      const balances = new Map();

      for (const row of grouped) {
        const quantity = Number(row._sum.quantity ?? 0);

        const signed = STOCK_IN_TYPES.includes(row.type)
          ? quantity
          : STOCK_OUT_TYPES.includes(row.type)
            ? -quantity
            : 0;

        balances.set(row.productId, (balances.get(row.productId) ?? 0) + signed);
      }

      for (const product of products) {
        if (!product.trackStock) {
          continue;
        }

        const available = balances.get(product.id) ?? 0;

        const requested = requestedByProduct.get(product.id) ?? 0;

        if (requested > available) {
          throw new Error(
            `Insufficient stock for "${product.name}": only ${available} available, ${requested} requested`,
          );
        }
      }
    }

    const sale = await tx.sale.create({
      data: {
        tenantId,

        customerId,

        saleNumber: generateSaleNumber(),

        status,

        subtotal: totals.subtotal,

        discount: totals.discount,

        tax: totals.tax,

        total: totals.total,

        paidAmount: totals.paidAmount,

        dueAmount: totals.dueAmount,

        soldAt: soldAtDate,
      },
    });

    for (const item of resolvedItems) {
      const lineTotal = Number(item.quantity) * Number(item.unitPrice);

      await tx.saleItem.create({
        data: {
          tenantId,

          saleId: sale.id,

          productId: item.productId,

          quantity: item.quantity,

          unitId: item.unitId,

          unitName: item.unitName,

          conversion: item.conversion,

          unitPrice: item.unitPrice,

          unitCost:
            item.unitCost ??
            (() => {
              const product = products.find((p) => p.id === item.productId);
              return product?.purchasePrice !== null &&
                product?.purchasePrice !== undefined
                ? Number(product.purchasePrice) * item.conversion
                : null;
            })(),

          discount: item.discount ?? 0,

          lineTotal,
        },
      });

      await tx.stockMovement.create({
        data: {
          tenantId,

          productId: item.productId,

          saleId: sale.id,

          type: "SALE",

          quantity: item.baseQuantity,
        },
      });
    }

    if (paidAmount > 0) {
      await tx.payment.create({
        data: {
          tenantId,

          saleId: sale.id,

          amount: paidAmount,

          method: paymentMethod,

          status: "COMPLETED",

          paidAt: new Date(),
        },
      });
    }

    return sale;
    },
    // MEDIUM #19: Serializable so two simultaneous sales cannot both
    // pass the stock guard against the same balance.
    { isolationLevel: "Serializable" },
  );
}
