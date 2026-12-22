import prisma from "@/lib/db/prisma";

import { validateImportedProduct } from "./product-import-validation";

import { findExistingProduct } from "./product-import-matcher";
import { MAX_IMPORT_ROWS } from "./import-constants";

export async function importProducts({ tenantId, products }) {
  if (products.length > MAX_IMPORT_ROWS) {
    throw new Error(
      `File has ${products.length} rows — the limit is ${MAX_IMPORT_ROWS} rows per import`,
    );
  }

  const report = {
    total: products.length,

    created: 0,

    updated: 0,

    failed: 0,

    errors: [],
  };

  for (let index = 0; index < products.length; index++) {
    const product = products[index];

    try {
      const errors = validateImportedProduct(product);

      if (errors.length) {
        report.failed++;

        report.errors.push({
          row: index + 2,

          name: product.name,

          errors,
        });

        continue;
      }

      /*
        Category handling
      */

      let category = await prisma.category.findFirst({
        where: {
          tenantId,

          name: {
            equals: product.category,

            mode: "insensitive",
          },
        },
      });

      if (!category) {
        category = await prisma.category.create({
          data: {
            tenantId,

            name: product.category,
          },
        });
      }

      /*
        Unit handling
      */

      let unit = await prisma.unit.findFirst({
        where: {
          tenantId,

          name: {
            equals: product.unit,

            mode: "insensitive",
          },
        },
      });

      if (!unit) {
        unit = await prisma.unit.create({
          data: {
            tenantId,

            name: product.unit,

            shortCode: product.unit
              .replace(/[^a-z0-9]/gi, "")
              .substring(0, 3)
              .toUpperCase() || "PC",
          },
        });
      }

      /*
        Duplicate check
      */

      const existing = await findExistingProduct({
        tenantId,

        name: product.name,

        barcode: product.barcode,

        sku: product.sku,
      });

      if (existing) {
        // MEDIUM #20: update + selling-unit upsert in one transaction.
        // Previously updateMany silently matched zero rows when the
        // unit changed, stranding the product with no valid
        // selling-unit row for its new base unit.
        await prisma.$transaction(async (tx) => {
          await tx.product.update({
            where: { id: existing.id },
            data: {
              categoryId: category.id,
              baseUnitId: unit.id,
              sku: product.sku ?? undefined,
              barcode: product.barcode ?? undefined,
              deletedAt: null,
              purchasePrice: product.purchasePrice,
              salePrice: product.salePrice,
              minimumStock: product.minimumStock,
              isActive: true,
            },
          });

          const existingUnit = await tx.productUnit.findFirst({
            where: { productId: existing.id, unitId: unit.id },
          });

          await tx.productUnit.updateMany({
            where: { productId: existing.id, NOT: { unitId: unit.id } },
            data: { isDefault: false },
          });

          if (existingUnit) {
            await tx.productUnit.update({
              where: { id: existingUnit.id },
              data: {
                sellingPrice: product.salePrice,
                purchasePrice: product.purchasePrice,
                isActive: true,
                isDefault: true,
              },
            });
          } else {
            await tx.productUnit.create({
              data: {
                tenantId,
                productId: existing.id,
                unitId: unit.id,
                conversion: 1,
                sellingPrice: product.salePrice,
                purchasePrice: product.purchasePrice,
                isDefault: true,
                isActive: true,
              },
            });
          }
        });

        report.updated++;
      } else {
        const newProduct = await prisma.product.create({
          data: {
            tenantId,

            categoryId: category.id,

            baseUnitId: unit.id,

            name: product.name,

            sku: product.sku,

            barcode: product.barcode,

            purchasePrice: product.purchasePrice,

            salePrice: product.salePrice,

            minimumStock: product.minimumStock,

            productUnits: {
              create: {
                tenantId,

                unitId: unit.id,

                conversion: 1,

                sellingPrice: product.salePrice,

                purchasePrice: product.purchasePrice,

                isDefault: true,
              },
            },
          },
        });

        report.created++;
      }
    } catch (error) {
      report.failed++;

      report.errors.push({
        row: index + 2,

        name: product.name,

        error:
          error.code === "P2002"
            ? "A product with this SKU or barcode already exists"
            : error.message,
      });
    }
  }

  return report;
}
