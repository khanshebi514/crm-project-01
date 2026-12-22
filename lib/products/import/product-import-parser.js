import { parseSpreadsheet } from "@/lib/spreadsheet/spreadsheet";


function parseNumber(value) {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value === "number") return value;
  // Accept "1,200" / "Rs 1,200" style cells.
  return Number(String(value).replace(/,/g, "").replace(/^rs\.?\s*/i, "").trim());
}

function normalizeKey(key) {
  return String(key).toLowerCase().trim().replace(/\s+/g, " ");
}

export function parseProductFile(buffer) {
  const rows = parseSpreadsheet(buffer);

  return rows.map((row) => {
    const data = {};

    Object.keys(row).forEach((key) => {
      data[normalizeKey(key)] = row[key];
    });

    return {
      name: data["name"]?.toString().trim() || "",

      sku: data["sku"]?.toString().trim() || null,

      barcode: data["barcode"]?.toString().trim() || null,

      category: data["category"]?.toString().trim() || null,

      unit: data["unit"]?.toString().trim() || null,

      purchasePrice: parseNumber(data["purchase price"]),

      salePrice: parseNumber(data["sale price"]),

      minimumStock: parseNumber(data["minimum stock"]),
    };
  });
}
