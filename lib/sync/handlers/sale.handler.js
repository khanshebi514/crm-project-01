import { createSale } from "@/lib/sales/sale-service";

export async function saleSyncHandler(operation) {
  const payload =
    typeof operation.payload === "string"
      ? JSON.parse(operation.payload)
      : operation.payload;

  const sale = await createSale({
    tenantId: operation.tenantId,

    userId: operation.userId,

    customerId: payload.customerId ?? null,

    items: payload.items,

    discount: payload.discount ?? 0,

    tax: payload.tax ?? 0,

    paidAmount: payload.paidAmount ?? 0,

    paymentMethod: payload.paymentMethod ?? "CASH",

    soldAt: payload.soldAt ?? null,
  });

  return {
    message: "Sale sync successful",

    saleId: sale.id,
  };
}
