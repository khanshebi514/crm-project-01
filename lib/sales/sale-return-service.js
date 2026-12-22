import prisma from "@/lib/db/prisma";

// Reverses a whole sale — used by both Return (goods came back) and
// Cancel (sale was a mistake). Everything happens in one transaction:
//   1. Every sold item goes back into stock (SALE_RETURN movements).
//   2. Payments taken for the sale are marked REFUNDED.
//   3. The sale becomes REFUNDED (return) or CANCELED (cancel) with no
//      amount due. Customer khata, reports and dashboard totals all
//      exclude CANCELED/REFUNDED sales, so every number adjusts itself.
export async function reverseSale({ tenantId, saleId, mode }) {
  if (!["RETURN", "CANCEL"].includes(mode)) {
    throw new Error("Invalid reversal mode");
  }

  return await prisma.$transaction(async (tx) => {
    const sale = await tx.sale.findFirst({
      where: {
        id: saleId,
        tenantId,
      },

      include: {
        items: true,
      },
    });

    if (!sale) {
      throw new Error("Sale not found");
    }

    if (sale.status === "CANCELED" || sale.status === "REFUNDED") {
      throw new Error("This sale has already been returned or canceled");
    }

    // Only bring back what is still with the customer. If part of this
    // sale was already returned earlier (partial returns), those base
    // units are already in stock — returning them again would create
    // phantom stock.
    const returnedPool = new Map(
      await getReturnedQuantities(tx, tenantId, sale.id),
    );

    for (const item of sale.items) {
      const soldBase = Number(item.quantity) * Number(item.conversion ?? 1);

      const alreadyBack = returnedPool.get(item.productId) ?? 0;

      const consumed = Math.min(alreadyBack, soldBase);

      returnedPool.set(item.productId, alreadyBack - consumed);

      const remaining = soldBase - consumed;

      if (remaining <= 0) {
        continue;
      }

      await tx.stockMovement.create({
        data: {
          tenantId,

          productId: item.productId,

          saleId: sale.id,

          type: "SALE_RETURN",

          quantity: remaining,

          notes: mode === "RETURN" ? "Full sale return" : "Sale canceled",
        },
      });
    }

    await tx.payment.updateMany({
      where: {
        tenantId,

        saleId: sale.id,

        status: "COMPLETED",
      },

      data: {
        status: "REFUNDED",
      },
    });

    const updated = await tx.sale.update({
      where: {
        id: sale.id,
      },

      data: {
        status: mode === "RETURN" ? "REFUNDED" : "CANCELED",

        dueAmount: 0,
      },
    });

    return updated;
  });
}

function round2(value) {
  return Math.round(Number(value) * 100) / 100;
}

// How much of each product of a sale has already come back, from the
// SALE_RETURN movements recorded against it.
export async function getReturnedQuantities(db, tenantId, saleId) {
  const grouped = await db.stockMovement.groupBy({
    by: ["productId"],

    where: {
      tenantId,

      saleId,

      type: "SALE_RETURN",
    },

    _sum: {
      quantity: true,
    },
  });

  return new Map(
    grouped.map((row) => [row.productId, Number(row._sum.quantity ?? 0)]),
  );
}

// Partial return: the customer brings back some items (or part of a
// quantity). Stock goes back for exactly what was returned, the sale
// total shrinks by the returned items' value, and if the customer had
// paid more than the new total, the extra cash is marked refunded —
// newest payments first, splitting a payment when only part of it is
// refunded. When everything has come back, the sale closes as REFUNDED.
export async function returnSaleItems({ tenantId, saleId, items }) {
  if (!Array.isArray(items) || !items.length) {
    throw new Error("Select at least one item to return");
  }

  return await prisma.$transaction(async (tx) => {
    const sale = await tx.sale.findFirst({
      where: {
        id: saleId,
        tenantId,
      },

      include: {
        items: true,
      },
    });

    if (!sale) {
      throw new Error("Sale not found");
    }

    if (sale.status === "CANCELED" || sale.status === "REFUNDED") {
      throw new Error("This sale has already been returned or canceled");
    }

    // Stock is tracked in BASE units, while the request is in the units
    // the items were sold in. Convert per line: base = sold × conversion.
    // (getReturnedQuantities reads stock movements, so it is base too.)
    const returnedBefore = await getReturnedQuantities(tx, tenantId, sale.id);

    const requestedLines = [];

    const requestedBaseByProduct = new Map();

    for (const entry of items) {
      const item = sale.items.find((i) => i.id === entry.itemId);

      if (!item) {
        throw new Error("An item in this return does not belong to the sale");
      }

      const qty = Number(entry.quantity);

      if (!qty || qty <= 0) {
        continue;
      }

      const baseQuantity = qty * Number(item.conversion ?? 1);

      requestedLines.push({
        item,

        quantity: qty,

        baseQuantity,
      });

      requestedBaseByProduct.set(
        item.productId,
        (requestedBaseByProduct.get(item.productId) ?? 0) + baseQuantity,
      );
    }

    if (!requestedLines.length) {
      throw new Error("Select at least one item to return");
    }

    // Sold totals per product in BASE units (a product can appear on
    // more than one line, possibly in different units).
    const soldByProduct = new Map();

    for (const line of sale.items) {
      const entry = soldByProduct.get(line.productId) ?? {
        baseQuantity: 0,
      };

      entry.baseQuantity +=
        Number(line.quantity) * Number(line.conversion ?? 1);

      soldByProduct.set(line.productId, entry);
    }

    for (const [productId, baseQuantity] of requestedBaseByProduct) {
      const sold = soldByProduct.get(productId);

      const alreadyReturned = returnedBefore.get(productId) ?? 0;

      const remainingBase = sold.baseQuantity - alreadyReturned;

      if (baseQuantity > remainingBase + 1e-9) {
        throw new Error(
          "Cannot return more than what is still with the customer",
        );
      }
    }

    // Gross value of the returned portions: fair share of each line
    // total (respects any line-level discount).
    let returnedGross = 0;

    for (const { item, quantity } of requestedLines) {
      const unitValue = Number(item.lineTotal) / Number(item.quantity);

      returnedGross += round2(unitValue * quantity);
    }

    returnedGross = round2(returnedGross);

    // The sale-level discount (and tax) belongs to the WHOLE bill, so a
    // returned portion only earns back its fair share: returning half
    // the goods on a 20%-discounted bill refunds half of what was
    // actually charged for them, not half the sticker price. Recompute
    // the bill for what the customer keeps — discount and tax shrink in
    // the same proportion — and refund the difference. This also keeps
    // subtotal/discount/tax on the sale consistent with its new total,
    // so the receipt breakdown always adds up.
    const subtotal = Number(sale.subtotal);

    const discount = Number(sale.discount);

    const tax = Number(sale.tax);

    const keepRatio =
      subtotal > 0
        ? Math.min(1, Math.max(0, (subtotal - returnedGross) / subtotal))
        : 0;

    const newSubtotal = round2(subtotal - returnedGross);

    const newDiscount = round2(discount * keepRatio);

    const newTax = round2(tax * keepRatio);

    const newTotal = Math.max(
      0,

      round2(newSubtotal - newDiscount + newTax),
    );

    const returnedValue = Math.max(
      0,

      round2(Number(sale.total) - newTotal),
    );

    // Stock back in (base units).
    for (const { item, baseQuantity } of requestedLines) {
      await tx.stockMovement.create({
        data: {
          tenantId,

          productId: item.productId,

          saleId: sale.id,

          type: "SALE_RETURN",

          quantity: baseQuantity,

          notes: "Partial return",
        },
      });
    }

    const paidAmount = Number(sale.paidAmount);

    // Cash the customer overpaid against the new, smaller total goes
    // back to them.
    let cashRefund = Math.max(0, round2(paidAmount - newTotal));

    const newPaid = round2(paidAmount - cashRefund);

    if (cashRefund > 0) {
      const payments = await tx.payment.findMany({
        where: {
          tenantId,

          saleId: sale.id,

          status: "COMPLETED",
        },

        orderBy: {
          createdAt: "desc",
        },
      });

      for (const payment of payments) {
        if (cashRefund <= 0) {
          break;
        }

        const amount = Number(payment.amount);

        if (amount <= cashRefund) {
          await tx.payment.update({
            where: {
              id: payment.id,
            },

            data: {
              status: "REFUNDED",
            },
          });

          cashRefund = round2(cashRefund - amount);
        } else {
          await tx.payment.update({
            where: {
              id: payment.id,
            },

            data: {
              amount: round2(amount - cashRefund),
            },
          });

          await tx.payment.create({
            data: {
              tenantId,

              saleId: sale.id,

              amount: cashRefund,

              method: payment.method,

              status: "REFUNDED",

              paidAt: new Date(),
            },
          });

          cashRefund = 0;
        }
      }
    }

    // Is anything still with the customer after this return?
    const returnedAfter = await getReturnedQuantities(tx, tenantId, sale.id);

    const allReturned = [...soldByProduct.entries()].every(
      ([productId, sold]) =>
        (returnedAfter.get(productId) ?? 0) >= sold.baseQuantity - 1e-9,
    );

    const status = allReturned
      ? "REFUNDED"
      : newTotal <= 0
        ? "COMPLETED"
        : newPaid <= 0
          ? "UNPAID"
          : newPaid >= newTotal
            ? "COMPLETED"
            : "PARTIALLY_PAID";

    const updated = await tx.sale.update({
      where: {
        id: sale.id,
      },

      data: {
        subtotal: newSubtotal,

        discount: newDiscount,

        tax: newTax,

        total: newTotal,

        paidAmount: newPaid,

        dueAmount: allReturned ? 0 : Math.max(round2(newTotal - newPaid), 0),

        status,
      },
    });

    return {
      sale: updated,

      returnedValue,

      cashRefund: round2(paidAmount - newPaid),
    };
  });
}

export async function findSaleByNumber({ tenantId, number }) {
  const cleaned = String(number || "").trim();

  if (!cleaned) {
    return null;
  }

  const sale = await prisma.sale.findFirst({
    where: {
      tenantId,

      OR: [{ saleNumber: cleaned }, { id: cleaned }],
    },

    include: {
      customer: {
        select: {
          name: true,

          phone: true,
        },
      },

      items: {
        include: {
          product: {
            select: {
              name: true,
            },
          },
        },
      },
    },
  });

  if (!sale) {
    return null;
  }

  const returned = await getReturnedQuantities(prisma, tenantId, sale.id);

  // LOW #35: movements track returned BASE units per product. On a
  // multi-line sale of the same product (e.g. 1 dozen + 6 pieces),
  // showing the full returned pool on every line made "returned"
  // exceed each line's sold quantity. Allocate the pool across the
  // product's lines in order, capped at each line's base quantity —
  // the same allocation reverseSale already uses.
  const returnedPool = new Map(returned);
  const returnedByItemId = new Map();
  for (const item of sale.items) {
    const conversion = Number(item.conversion ?? 1) || 1;
    const soldBase = Number(item.quantity) * conversion;
    const pool = returnedPool.get(item.productId) ?? 0;
    const consumed = Math.min(pool, soldBase);
    returnedPool.set(item.productId, pool - consumed);
    returnedByItemId.set(item.id, consumed / conversion);
  }

  return {
    ...sale,

    subtotal: Number(sale.subtotal),

    discount: Number(sale.discount),

    tax: Number(sale.tax),

    total: Number(sale.total),

    paidAmount: Number(sale.paidAmount),

    dueAmount: Number(sale.dueAmount),

    items: sale.items.map((item) => ({
      ...item,

      quantity: Number(item.quantity),

      unitPrice: Number(item.unitPrice),

      lineTotal: Number(item.lineTotal),

      returnedQuantity: returnedByItemId.get(item.id) ?? 0,

      unitName: item.unitName ?? null,

      conversion: Number(item.conversion ?? 1),
    })),
  };
}
