import prisma from "@/lib/db/prisma";

export async function getProducts({
  tenantId,
  search = "",
  categoryId = null,
  page = 1,
  limit = 20,
}) {
  const skip = (page - 1) * limit;

  const where = {
    tenantId,
    deletedAt: null,

    ...(categoryId ? { categoryId } : {}),

    ...(search.trim()
      ? {
          OR: [
            {
              name: {
                contains: search.trim(),
                mode: "insensitive",
              },
            },
            {
              sku: {
                contains: search.trim(),
                mode: "insensitive",
              },
            },
            {
              barcode: {
                contains: search.trim(),
                mode: "insensitive",
              },
            },
          ],
        }
      : {}),
  };

  const [products, total] = await Promise.all([
    prisma.product.findMany({
      skip,

      take: limit,

      where,

      select: {
        id: true,
        name: true,
        sku: true,
        barcode: true,

        purchasePrice: true,
        salePrice: true,
        minimumStock: true,

        category: {
          select: {
            name: true,
          },
        },

        baseUnit: {
          select: {
            name: true,
          },
        },

        productUnits: {
          select: {
            sellingPrice: true,
            conversion: true,

            unit: {
              select: {
                name: true,
              },
            },
          },
        },
      },

      orderBy: {
        createdAt: "desc",
      },
    }),

    prisma.product.count({
      where,
    }),
  ]);

  const formattedProducts = products.map((product) => ({
    ...product,

    purchasePrice: product.purchasePrice ? Number(product.purchasePrice) : null,

    salePrice: Number(product.salePrice),

    minimumStock: product.minimumStock ? Number(product.minimumStock) : null,

    productUnits: product.productUnits.map((item) => ({
      ...item,

      conversion: Number(item.conversion),

      sellingPrice: Number(item.sellingPrice),
    })),
  }));

  return {
    products: formattedProducts,

    total,

    page,

    limit,
  };
}

export async function getProductById({ tenantId, productId }) {
  const product = await prisma.product.findFirst({
    where: {
      id: productId,
      tenantId,
      deletedAt: null,
    },

    include: {
      category: true,

      baseUnit: true,

      productUnits: {
        include: {
          unit: true,
        },
      },

      stockMovements: {
        orderBy: {
          createdAt: "desc",
        },

        take: 50,
      },
    },
  });

  if (!product) {
    throw new Error("Product not found");
  }

  return {
    ...product,

    purchasePrice: product.purchasePrice ? Number(product.purchasePrice) : null,

    salePrice: Number(product.salePrice),

    minimumStock: product.minimumStock ? Number(product.minimumStock) : null,

    productUnits: product.productUnits.map((item) => ({
      ...item,

      conversion: Number(item.conversion),

      sellingPrice: Number(item.sellingPrice),
    })),
  };
}
