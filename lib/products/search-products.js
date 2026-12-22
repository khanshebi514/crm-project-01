import prisma from "@/lib/db/prisma";

import { getBalancesForProducts } from "@/lib/inventory/stock-service";

export async function searchProducts({ tenantId, query }) {
  // Never run unscoped: with tenantId undefined Prisma silently drops
  // the filter and would return every shop's products (this happened —
  // the search route once passed a non-existent field here).
  if (!tenantId) {
    throw new Error("Tenant is required for product search");
  }

  if (!query) {
    return [];
  }

  const products = await prisma.product.findMany({
    where: {
      tenantId,

      isActive: true,

      name: {
        contains: query,
        mode: "insensitive",
      },
    },

    select: {
      id: true,

      name: true,

      salePrice: true,

      sku: true,

      trackStock: true,

      baseUnit: {
        select: {
          id: true,

          name: true,

          shortCode: true,
        },
      },

      productUnits: {
        where: {
          isActive: true,
        },

        select: {
          unitId: true,

          conversion: true,

          sellingPrice: true,

          isDefault: true,

          unit: {
            select: {
              name: true,

              shortCode: true,
            },
          },
        },
      },
    },

    take: 10,
  });

  const balances = await getBalancesForProducts(
    tenantId,
    products.map((product) => product.id),
  );

  return products.map((product) => {
    // Selling units for the POS: the product's configured units, or a
    // single implicit base unit when none are configured.
    const units = product.productUnits.length
      ? product.productUnits.map((pu) => ({
          unitId: pu.unitId,

          unitName: pu.unit.name,

          shortCode: pu.unit.shortCode,

          conversion: Number(pu.conversion),

          sellingPrice: Number(pu.sellingPrice),

          isDefault: pu.isDefault,
        }))
      : [
          {
            unitId: product.baseUnit?.id ?? null,

            unitName: product.baseUnit?.name ?? "Piece",

            shortCode: product.baseUnit?.shortCode ?? "PC",

            conversion: 1,

            sellingPrice: Number(product.salePrice),

            isDefault: true,
          },
        ];

    return {
      id: product.id,

      name: product.name,

      salePrice: Number(product.salePrice),

      sku: product.sku,

      trackStock: product.trackStock,

      stock: balances.get(product.id) ?? 0,

      baseUnitName: product.baseUnit?.shortCode ?? null,

      units,
    };
  });
}
