import { generateXlsx } from "@/lib/spreadsheet/spreadsheet";

export function generateProductExcel(products) {
  const data = products.map((product) => ({
    Name: product.name,

    SKU: product.sku || "",

    Barcode: product.barcode || "",

    Category: product.category?.name || "",

    Unit: product.baseUnit?.name || "",

    "Purchase Price":
      product.purchasePrice !== null && product.purchasePrice !== undefined
        ? Number(product.purchasePrice)
        : "",

    "Sale Price":
      product.salePrice !== null && product.salePrice !== undefined
        ? Number(product.salePrice)
        : "",

    "Minimum Stock":
      product.minimumStock !== null && product.minimumStock !== undefined
        ? Number(product.minimumStock)
        : "",
  }));

  return generateXlsx(data, "Products");
}
