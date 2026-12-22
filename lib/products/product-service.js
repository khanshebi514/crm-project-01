import prisma from "@/lib/db/prisma";

import { validateProductInput } from "./product-validation";

export async function createProduct({
  tenantId,

  categoryId = null,

  baseUnitId = null,

  name,

  sku = null,

  barcode = null,
  purchasePrice = null,
  salePrice = null,

  minimumStock = null,

  trackStock = true,

  productUnits = [],
}) {
  validateProductInput({
    name,
    salePrice,
    purchasePrice,
    minimumStock,
    productUnits,
  });

  return await prisma.$transaction(async (tx) => {
    const product = await tx.product.create({
      data: {
        tenantId,

        categoryId,

        baseUnitId,

        name,

        sku,

        barcode,

        purchasePrice:
          purchasePrice === null || purchasePrice === undefined || purchasePrice === ""
            ? null
            : Number(purchasePrice),

        salePrice: salePrice ? Number(salePrice) : 0,

        minimumStock:
          minimumStock === null || minimumStock === undefined || minimumStock === ""
            ? null
            : Number(minimumStock),

        trackStock: Boolean(trackStock),
      },
    });

    if (productUnits.length) {
      await tx.productUnit.createMany({
        data: productUnits.map((item, index) => ({
          tenantId,

          productId: product.id,

          unitId: item.unitId,

          conversion: Number(item.conversion),

          sellingPrice: Number(item.sellingPrice),

          purchasePrice: item.purchasePrice
            ? Number(item.purchasePrice)
            : null,

          // The base unit's row is the default selling unit (fall back to
          // the first row when no base unit is set).
          isDefault: baseUnitId
            ? item.unitId === baseUnitId
            : index === 0,
        })),
      });
    }

    return await tx.product.findFirst({
      where: {
        id: product.id,
      },

      include: {
        category: true,

        baseUnit: true,

        productUnits: {
          include: {
            unit: true,
          },
        },
      },
    });
  });
}
export async function updateProduct({
  tenantId,

  productId,

  categoryId = null,

  baseUnitId = null,

  name,

  sku = null,

  barcode = null,

  purchasePrice = null,

  salePrice = null,

  minimumStock = null,

  trackStock = true,

  productUnits = [],
}) {
  validateProductInput({
    name,
    salePrice,
    purchasePrice,
    minimumStock,
    productUnits,
  });

  return await prisma.$transaction(async (tx) => {
    const existing = await tx.product.findFirst({
      where: {
        id: productId,

        tenantId,

        deletedAt: null,
      },
    });

    if (!existing) {
      throw new Error("Product not found");
    }
    const product = await tx.product.update({
      where: {
        id: productId,
      },

      data: {
        categoryId,

        baseUnitId,

        name,

        sku,

        barcode,

        purchasePrice:
          purchasePrice === null || purchasePrice === undefined || purchasePrice === ""
            ? null
            : Number(purchasePrice),

        salePrice: salePrice ? Number(salePrice) : 0,

        minimumStock:
          minimumStock === null || minimumStock === undefined || minimumStock === ""
            ? null
            : Number(minimumStock),

        trackStock: Boolean(trackStock),
      },
    });
    // Remove old product units

    await tx.productUnit.deleteMany({
      where: {
        productId,

        tenantId,
      },
    });

    // Create new product units

    if (productUnits.length) {
      await tx.productUnit.createMany({
        data: productUnits.map((item, index) => ({
          tenantId,

          productId: product.id,

          unitId: item.unitId,

          conversion: Number(item.conversion),

          sellingPrice: Number(item.sellingPrice),

          purchasePrice: item.purchasePrice
            ? Number(item.purchasePrice)
            : null,

          isDefault: baseUnitId
            ? item.unitId === baseUnitId
            : index === 0,
        })),
      });
    }

    return await tx.product.findFirst({
      where: {
        id: product.id,
      },

      include: {
        category: true,

        baseUnit: true,

        productUnits: {
          include: {
            unit: true,
          },
        },
      },
    });
  });
}
export async function deleteProduct({
  tenantId,

  productId,
}) {
  const result = await prisma.product.updateMany({
    where: {
      id: productId,

      tenantId,

      deletedAt: null,
    },

    data: {
      deletedAt: new Date(),

      isActive: false,
    },
  });

  if (result.count === 0) {
    throw new Error("Product not found");
  }

  return true;
}
