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

export function parseCustomerFile(buffer) {
  const rows = parseSpreadsheet(buffer);

  return rows.map((row) => {
    const data = {};

    Object.keys(row).forEach((key) => {
      data[normalizeKey(key)] = row[key];
    });

    const balanceRaw =
      data["opening balance"] ?? data["balance"] ?? data["openingbalance"] ?? "";

    return {
      name: data["name"]?.toString().trim() || "",

      phone: data["phone"]?.toString().trim() || null,

      email: data["email"]?.toString().trim() || null,

      openingBalance: parseNumber(balanceRaw) ?? 0,
    };
  });
}
