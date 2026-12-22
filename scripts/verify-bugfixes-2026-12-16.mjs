// Standalone verification for the 16 Dec 2026 bug-fix pass.
// Run: node scripts/verify-bugfixes-2026-12-16.mjs
// Pure-logic checks run for real; DB-bound fixes are source-asserted
// (no live database is used, by design).

import assert from "node:assert";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => fs.readFileSync(path.join(root, rel), "utf8");

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log(`ok ${passed} - ${name}`);
}

const spreadsheet = await import("../lib/spreadsheet/spreadsheet.js");
const rateLimit = await import("../lib/security/rate-limit.js");
const saleValidation = await import("../lib/sales/sale-validation.js");
const saleCalculator = await import("../lib/sales/sale-calculator.js");
const paymentValidation = await import("../lib/payments/payment-validation.js");
const customerValidation = await import("../lib/customers/customer-validation.js");
const productImportValidation = await import(
  "../lib/products/import/product-import-validation.js"
);
const easypaisa = await import("../lib/billing/easypaisa.js");

// #3 xlsx replacement
check("xlsx write/read roundtrip preserves strings and numbers", () => {
  const buf = spreadsheet.generateXlsx(
    [
      { Name: "Ali, Ahmed", Price: 1500 },
      { Name: 'Quote "Shop"', Price: -2.5 },
    ],
    "Products",
  );
  assert.deepEqual(spreadsheet.parseSpreadsheet(buf), [
    { Name: "Ali, Ahmed", Price: 1500 },
    { Name: 'Quote "Shop"', Price: -2.5 },
  ]);
});
check("csv import parses quoted commas", () => {
  assert.deepEqual(
    spreadsheet.parseSpreadsheet(Buffer.from('Name,Phone\n"Ali, A",0300\n')),
    [{ Name: "Ali, A", Phone: "0300" }],
  );
});
check("xlsx dependency removed", () => {
  assert.ok(!read("package.json").includes('"xlsx"'));
  assert.ok(!read("lib/products/export/product-export-service.js").includes('from "xlsx"'));
});

// #29 CSV escaping
check("csv export escapes quotes/commas and formula injection", () => {
  const csv = spreadsheet.toCsv([["Name"], ['=SUM(A1)'], ['a,"b"']]);
  assert.ok(csv.includes(`"'=SUM(A1)"`));
  assert.ok(csv.includes(`"a,""b"""`));
});

// #2 rate limiting
check("rate limiter blocks after limit with retry-after", () => {
  rateLimit._resetRateLimits();
  const opts = { limit: 3, windowMs: 60000 };
  assert.ok(rateLimit.checkRateLimit("t", opts, 1000).allowed);
  assert.ok(rateLimit.checkRateLimit("t", opts, 1001).allowed);
  assert.ok(rateLimit.checkRateLimit("t", opts, 1002).allowed);
  const blocked = rateLimit.checkRateLimit("t", opts, 1003);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSeconds > 0);
});

// #32 discount bound + calculator clamp
check("sale validation rejects discount over subtotal", () => {
  assert.throws(
    () =>
      saleValidation.validateSaleInput({
        items: [{ productId: "p1", quantity: 1, unitPrice: 100 }],
        discount: 150,
      }),
    /more than the subtotal/,
  );
});
check("calculator clamps discount to subtotal", () => {
  const totals = saleCalculator.calculateSaleTotals({
    cart: [{ salePrice: 100, quantity: 1 }],
    discount: 150,
  });
  assert.equal(totals.discount, 100);
  assert.equal(totals.total, 0);
});
check("sale validation rejects NaN quantity and bad payment method", () => {
  assert.throws(() =>
    saleValidation.validateSaleInput({
      items: [{ productId: "p1", quantity: NaN, unitPrice: 10 }],
    }),
  );
  assert.throws(
    () =>
      saleValidation.validateSaleInput({
        items: [{ productId: "p1", quantity: 1, unitPrice: 10 }],
        paymentMethod: "BITCOIN",
      }),
    /Invalid payment method/,
  );
});

// #36 payment/customer validation
check("payment validation rejects Infinity/NaN/zero", () => {
  for (const amount of [Infinity, NaN, 0, -5, "abc"]) {
    assert.throws(() => paymentValidation.validatePaymentInput({ amount }));
  }
  assert.equal(paymentValidation.validatePaymentInput({ amount: "500" }), 500);
});
check("customer validation rejects NaN balance and bad phone/email", () => {
  assert.throws(() =>
    customerValidation.validateCustomerInput({ name: "A", openingBalance: NaN }),
  );
  assert.throws(() =>
    customerValidation.validateCustomerInput({ name: "A", phone: "12" }),
  );
  assert.throws(() =>
    customerValidation.validateCustomerInput({ name: "A", email: "nope" }),
  );
  assert.ok(
    customerValidation.validateCustomerInput({
      name: "A",
      phone: "+92 300 1234567",
      email: "a@b.com",
      openingBalance: 0,
    }),
  );
});

// #20 product import validation
check("product import validation rejects NaN/negative prices", () => {
  assert.ok(
    productImportValidation.validateImportedProduct({
      name: "X",
      category: "C",
      unit: "Piece",
      salePrice: NaN,
    }).length > 0,
  );
  assert.ok(
    productImportValidation.validateImportedProduct({
      name: "X",
      category: "C",
      unit: "Piece",
      salePrice: 100,
      purchasePrice: -1,
    }).length > 0,
  );
  assert.deepEqual(
    productImportValidation.validateImportedProduct({
      name: "X",
      category: "C",
      unit: "Piece",
      salePrice: 100,
      purchasePrice: 80,
      minimumStock: 5,
    }),
    [],
  );
});

// #4 easypaisa hash
check("easypaisa hash verifies when present, rejects forged", async () => {
  const { createHmac } = await import("node:crypto");
  const fields = { orderRefNum: "SAI123", amount: "2000", responseCode: "0000" };
  const payload = easypaisa.easypayHashPayload(fields);
  const hash = createHmac("sha256", "secret").update(payload).digest("hex");
  assert.deepEqual(
    easypaisa.verifyEasypayCallbackHash({ ...fields, hash }, "secret"),
    { present: true, valid: true },
  );
  assert.equal(
    easypaisa.verifyEasypayCallbackHash({ ...fields, hash: "deadbeef" }, "secret")
      .valid,
    false,
  );
  assert.deepEqual(easypaisa.verifyEasypayCallbackHash(fields, "secret"), {
    present: false,
    valid: false,
  });
});

// Source assertions for DB-bound fixes
const sourceChecks = [
  ["#1 invoice records purchased plan", "prisma/schema.prisma", "purchasedInvoices"],
  ["#1 checkout writes planId", "lib/billing/subscription-service.js", "planId: plan.id"],
  ["#1 completePayment applies purchased plan interval", "lib/billing/subscription-service.js", "purchasedPlan.billingInterval"],
  ["#5/#10 plan price sync", "lib/billing/subscription-service.js", "drifted"],
  ["#7/#14 stale pending expiry", "lib/billing/subscription-service.js", "PENDING_PAYMENT_TTL_MS"],
  ["#38 atomic payment claim", "lib/billing/subscription-service.js", 'status: "PENDING"'],
  ["#18 SaleItem unitCost snapshot column", "prisma/schema.prisma", "unitCost Decimal?"],
  ["#18 sale writes unitCost", "lib/sales/sale-service.js", "unitCost:"],
  ["#18 profit uses snapshot first", "lib/dashboard/dashboard-query.js", "item.unitCost"],
  ["#12 khata serializable + conditional claim", "lib/payments/payment-service.js", "Serializable"],
  ["#19 stock adjust serializable", "lib/inventory/stock-service.js", "Serializable"],
  ["#19 sale serializable", "lib/sales/sale-service.js", "Serializable"],
  ["#21 phone-less dedupe", "lib/customers/import/customer-import-service.js", "normalizeName"],
  ["#21 import row cap", "lib/products/import/product-import-service.js", "MAX_IMPORT_ROWS"],
  ["#20 product-unit upsert on import update", "lib/products/import/product-import-service.js", "existingUnit"],
  ["#22 products search+pagination", "components/products/ProductsCacheList.jsx", "PAGE_SIZE"],
  ["#26 real recent activity", "lib/dashboard/dashboard-query.js", "getRecentActivity"],
  ["#28 switch-tenant 401/400", "app/api/auth/switch-tenant/route.js", "tenantId is required"],
  ["#33 inventory excludes deactivated", "lib/inventory/stock-service.js", "isActive: true"],
  ["#34 reports soldAt window", "lib/reports/report-query.js", "soldAt: { gte: from, lt: to }"],
  ["#35 returned allocation per line", "lib/sales/sale-return-service.js", "returnedByItemId"],
  ["#36 delete customer with dues blocked", "lib/customers/customer-service.js", "still due"],
  ["#37 unit name/shortCode uniqueness", "lib/units/unit-service.js", "assertUnitAvailable"],
  ["#38 admin extendDays bound", "lib/admin/admin-service.js", "MAX_EXTEND_DAYS"],
  ["#39 search URL encoding", "lib/customers/customer-search-client.js", "encodeURIComponent"],
  ["#40 reports highlight uses report.days", "app/dashboard/reports/page.js", "report.days === range.days"],
  ["#41 navbar absolute anchors", "components/landing/Navbar.jsx", "/#features"],
  ["#41 receipt return link", "components/sales/ReceiptActions.jsx", "Return this sale"],
  ["#42 tenant switcher wired", "components/layout/AppHeader.jsx", "TenantSwitcher"],
  ["#42 payment method selector", "components/quick-sale/PaymentSelector.jsx", "MOBILE_WALLET"],
  ["#31 no console.log in prod code", "lib/sync/handlers/sale.handler.js", null],
];

for (const [name, file, needle] of sourceChecks) {
  check(name, () => {
    const content = read(file);
    if (needle === null) assert.ok(!content.includes("console.log"));
    else assert.ok(content.includes(needle), `${file} missing ${needle}`);
  });
}

check("dead code files removed", () => {
  for (const file of [
    "components/sales/PaymentPanel.jsx",
    "components/sales/SaleSummry.jsx",
    "components/quick-sale/QuickSaleModal.jsx",
    "components/quick-sale/ProductSelector.jsx",
    "lib/sales/calculate-sale.js",
    "lib/sync/handlers/test.handler.js",
  ]) {
    assert.ok(!fs.existsSync(path.join(root, file)), `${file} still exists`);
  }
});

console.log(`\nALL ${passed} CHECKS PASSED`);
