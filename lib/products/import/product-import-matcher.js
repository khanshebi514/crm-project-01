import prisma from "@/lib/db/prisma";

// Match an imported row to an existing product. Barcode/SKU are
// unique per tenant, so they win first — matching only name+barcode
// used to create duplicates or die on the unique constraint with a
// raw Prisma error.
export async function findExistingProduct({ tenantId, name, barcode, sku }) {
  if (barcode) {
    const byBarcode = await prisma.product.findFirst({
      where: { tenantId, barcode },
    });
    if (byBarcode) return byBarcode;
  }

  if (sku) {
    const bySku = await prisma.product.findFirst({
      where: { tenantId, sku },
    });
    if (bySku) return bySku;
  }

  return prisma.product.findFirst({
    where: {
      tenantId,
      deletedAt: null,
      name: { equals: name, mode: "insensitive" },
      barcode: barcode ?? null,
    },
  });
}
