# SAI Business Platform — Full Audit, Round 2 (25 Oct 2026)

Page-by-page + module-by-module code audit (75 routes, all API routes,
all lib modules, all pages/components). Status at audit time: build
PASS, 57 routes. Findings verified by reading the code; the three
CRITICAL items were re-verified by hand.

## CRITICAL — ALL THREE FIXED 25 Oct 2026 (see git/working copy)

Fix notes: #1 route now passes the session's activeTenantId and `searchProducts` throws on a missing tenantId so an unscoped query can never run silently again. #2 `reverseSale` now subtracts already-returned base units per product before creating movements. #3 order references are now 64-bit random (unguessable), the Easypaisa callback refuses to run when the provider is not configured, and completion still requires an exact-amount match against a PENDING payment. Residual: Easypay postback carries no verifiable signature in the basic hosted flow — before go-live, confirm against the merchant-issued guide whether a response hash is offered and enforce it in `readEasypayCallback`.

1. **POS product search leaks other shops' products** —
   `app/api/products/search/route.js` passes `user.tenantId` (undefined;
   the auth context has no such field) into `searchProducts`, so Prisma
   drops the tenant filter. Any signed-in shop sees every shop's
   products, prices, stock and units in Quick Sale search.
2. **Full return/cancel after a partial return double-adds stock** —
   `lib/sales/sale-return-service.js` `reverseSale` returns the FULL
   quantity of every line and never subtracts what `returnSaleItems`
   already took back. Phantom stock appears.
3. **Easypaisa callback has no authenticity check** —
   `lib/billing/easypaisa.js` never verifies any hash (the configured
   hash key is unused) and order references are predictable
   (`SAI<timestamp>`). A forged success POST can activate a
   subscription for free; a forged failure can kill a genuine pending
   payment. Must be fixed before Easypaisa goes live. (JazzCash is
   correctly HMAC-verified.)

## HIGH

HIGH #5 (partial-return discount over-refund) FIXED 28 Oct 2026 on user direction: partial returns now recompute the bill for what the customer keeps — subtotal, discount and tax shrink in the same proportion as the returned goods, and the refund is old total minus new total (fair share of what was actually charged). The sale's subtotal/discount/tax are updated too (fixes the related stale-breakdown MEDIUM), and a partial return can no longer strand a sale at total 0 with an UNPAID status (now COMPLETED). Full-return status handling unchanged.

HIGH #4 (offline sync false-synced) FIXED 27 Oct 2026 on user approval: the existing-operation branch now returns success only for SYNCED; FAILED/PROCESSING return success:false (+ HTTP 409 from the route), and the offline client also throws on any non-SYNCED status, so the queue retries instead of dropping the item. Residual (unchanged MEDIUM): a server operation stuck in PROCESSING is never re-executed server-side.

4. **Offline sync reports FAILED sales as synced** —
   `lib/sync/sync-service.js` returns `success: true` with the existing
   operation's status even when it is FAILED/PROCESSING; the client
   only checks `success`, drops the queued sale — the sale is lost
   silently.
5. **Partial returns ignore the sale-level discount** —
   `returnSaleItems` values items at gross line prices; on a discounted
   sale a partial return can wipe the whole bill / over-refund.
HIGH #6 (customer Excel export wrong khata) FIXED 10 Nov 2026: export totals now come from the canonical `getCustomerNetKhataMap` (same definition as the customer detail page) instead of the export's own sums — CANCELED/REFUNDED sales and REFUNDED/PENDING payments excluded, sale-time/allocated payments included. One file changed (`lib/customers/customer-export-query.js`); ESLint clean, `next build` PASS with a dummy DB; balances verified by code inspection against the canonical definition, not a live DB.

6. **Customer Excel export computes a wrong khata** —
   `lib/customers/customer-export-query.js` counts CANCELED/REFUNDED
   sales, counts REFUNDED payments, and misses sale-time/allocated
   payments entirely. Exported balances contradict the real khata.
HIGH #7 (dashboard profit ignores unit conversion) FIXED 10 Nov 2026: `getDashboardStats` now costs each line per SOLD unit — `ProductUnit.purchasePrice` for the unit sold when that row has one, otherwise `Product.purchasePrice` (per base unit) × the line's stored `conversion`. A dozen sold at Rs 1,200 with pieces costing Rs 80 now reports Rs 240 profit, not Rs 1,120. One file changed (`lib/dashboard/dashboard-query.js`); ESLint clean, `next build` PASS with a dummy DB; six logic cases verified standalone (per-unit row, fallback, null prices, base-unit sales unchanged). Residual (unchanged MEDIUM #18): profit still uses the product's CURRENT purchase price, not a cost snapshot at sale time, and still ignores sale-level discounts — history can still shift when prices change.

7. **Dashboard profit ignores unit conversion** —
   `lib/dashboard/dashboard-query.js` mixes sold-unit price/quantity
   with per-base-unit purchase price (e.g. dozen vs piece).
8. **Reports daily chart buckets by UTC day** —
   `lib/reports/report-query.js` uses local-day range bounds but UTC
   date keys; in Pakistan the bars shift a day and don't sum to the
   reported total.

## MEDIUM

9. Early renewal erases remaining paid days (`completePayment` resets
   the period from now instead of extending the current end).
10. Plan price shown vs charged can diverge forever after a price edit
    (`listPlans` reads config; checkout uses the stale DB plan).
11. Offline queue: operations stuck in PROCESSING are never retried;
    the retry-backoff table is dead code (no callers).
12. Two simultaneous khata payments can over-allocate a sale
    (no concurrency guard in `createCustomerPayment`).
13. A revoked bootstrap admin is silently re-granted at next login
    (`ensurePlatformAdmin` always upserts isActive: true).
MEDIUM #13 (revoked bootstrap admin re-granted at login) FIXED 14 Nov 2026: `ensurePlatformAdmin` no longer upserts — it now only creates the PlatformAdmin row when none exists (findUnique, then create); an existing row, active or revoked, is left exactly as it is, and the function returns the row's isActive state. The revocation itself was always real (isPlatformAdmin in route-access.js honours isActive), but the old upsert's update clause re-activated the row on the next login, silently restoring /admin access. The heal case still works: a row removed outright is recreated active, since a missing row is indistinguishable from one never granted — so the durable way to demote a bootstrap admin is isActive false, not row deletion. Login ignores the return value (it only awaits the call inside try/catch), so behaviour for normal logins is unchanged. One file changed (lib/admin/admin-bootstrap.js), no schema change; ESLint clean; `next build` PASS with a dummy DATABASE_URL (pre-generated Prisma client — the `prisma generate` step in `npm run build` is network-blocked in the sandbox, as before); standalone verify script 13/13 PASS (bug reproduced on old logic: revoked row re-activated; new logic leaves revoked revoked, still heals a missing row, leaves an active row active, writes nothing for non-bootstrap emails). Not verified on a live DB — check on Windows by setting a bootstrap admin's PlatformAdmin.isActive false, then logging in as them: /admin must stay denied until the row is re-activated.
14. Abandoned checkouts stay payable forever — stale PENDING payments
    can still activate at old prices/plans.
15. Partial return leaves subtotal/discount/tax stale, so the receipt
    breakdown no longer adds up to the sale total.
16. `createSale` silently uses conversion 1 when a sent unitId matches
    no active product unit (dozen price, 1 pc stock deduction).
MEDIUM #16 (createSale silent conversion-1 fallback) FIXED 13 Nov 2026: a sent unitId that matches no ACTIVE product unit (deleted/deactivated after the product was loaded, or a stale offline replay) now throws "The selected unit is no longer available…" instead of completing the sale with conversion 1 — the dozen was charged at dozen price while only 1 piece left stock, and the oversell guard under-counted the same request. A matched row with a missing/non-finite/<= 0 conversion throws too. The throw is inside the same prisma.$transaction, before any sale/stock row is written, and the /api/sales route already returns error.message, so the sale-confirm modal shows it. Legitimate base-unit sales are unaffected (POS sends unitId null for the base unit, lookup skipped). One file changed (lib/sales/sale-service.js), no schema change; ESLint clean; standalone verify script 15/15 PASS (bug reproduced on old logic: 2 dozen deducted 2 pcs; new logic throws on dangling/deactivated units, resolves a matched dozen to 24 pcs, base-unit sales unchanged). Not verified on a live DB — check on Windows by deactivating a unit after loading a product, then selling in that unit: the sale must refuse with the message, not complete.
17. Dashboard "total due" excludes customer opening balances —
    disagrees with the sum of customer khatas.
MEDIUM #17 (dashboard "total due" excludes opening balances) FIXED 11 Nov 2026: `getDashboardStats` now adds the sum of openingBalance over the tenant's live (deletedAt null) customers to totalDue, matching the one khata definition in lib/customers/customer-balance.js (openingBalance + valid sales - paid on sales - direct khata payments). Payment accounting was verified first and left alone: sale-time and allocated payments carry saleId with customerId NULL, so they already sit inside sale.paidAmount, and only unallocated advance rows (customerId set) are subtracted as khata payments. Walk-in (customer-less) unpaid sales still count in full, so the dashboard keeps covering dues no khata owns. One file changed (lib/dashboard/dashboard-query.js), no schema change; ESLint clean; `next build` PASS with a dummy DATABASE_URL (the `prisma generate` step in `npm run build` is network-blocked in the sandbox, as before); standalone verify script ALL CHECKS PASSED (gap closed to the khata sum, zero-opening ledgers unchanged, walk-in dues kept, deleted customers' openings excluded). Not verified on a live DB — check on Windows that Due Amount now equals the sum of customer khatas plus any walk-in dues.
18. Dashboard profit uses the product's CURRENT purchase price and
    ignores sale-level discounts (history changes when prices edit).
19. Stock race: `adjustStock` checks balance with no transaction;
    sale guard is check-then-write without locking.
20. Product import: update path can strand a product with no valid
    selling-unit row; missing/NaN or negative prices pass validation
    and fail later with raw DB errors.
21. Re-running a customer/supplier Excel import duplicates every
    phone-less row; imports run row-by-row with no cap/transaction.
22. Products page is hard-limited to the first 20 products — no
    search, no pagination; bigger catalogues are invisible there.
MEDIUM #23 (editing a product wipes its per-unit purchase prices) FIXED 11 Nov 2026: the edit modal now round-trips ProductUnit.purchasePrice in both unit mappings, and ProductUnitManager has a per-unit purchase-price input (new rows carry the field too), so updateProduct's delete-and-recreate no longer writes null on any edit; the create form gains the same input (createProduct already accepted the field). Two files changed, +34 lines, no deletions; ESLint no new errors (the modal's 1 set-state-in-effect error is pre-existing); `next build` PASS with a dummy DB; standalone verify script ALL CHECKS PASSED (a Decimal-like 80 survives the round-trip; a 0 cost survives as 0). This also protects HIGH #7's profit fix, which reads ProductUnit.purchasePrice. Not verified on a live DB — check on Windows by editing a product that has a per-unit cost.

23. Editing a product wipes its per-unit purchase prices (the edit
    form doesn't load them; the save writes null).
24. Quick Sale has NO tax input — taxRate is hardcoded 0, the confirm
    modal always shows Tax Rs 0 (backend supports tax; UI can't send).
MEDIUM #24 (Quick Sale has no tax input) FIXED 16 Nov 2026: the whole tax pipeline already existed — `taxRate` state, `calculateSaleTotals` with taxRate, `createSale({ tax: taxAmount })`, the confirm modal's Tax row, the API passing `body.tax`, and the receipt rendering `sale.tax` — but nothing ever called `setTaxRate`, so every Quick Sale recorded Tax Rs 0. A "Tax rate (%)" input now sits beside Discount, wired through a clamping `parseTaxRate` helper (empty stays empty, non-numbers become 0, range clamped 0–100, so a stray 150 or -5 can never overcharge). A second display fault rode along and is fixed in the same change: SaleSummary received discount/tax/total props but ignored them, and its "Total" row rendered the subtotal — it now renders Discount and Tax rows and the real total. Two files changed (`components/quick-sale/QuickSaleForm.jsx`, `components/quick-sale/SaleSummary.jsx`), no schema change, no backend change; ESLint clean; `next build` PASS with a dummy DB; standalone verify script 29/29 PASS (bug reproduced on pre-fix copies: setTaxRate had zero callers; shipped parseTaxRate executed: ""→"", 150→100, -5→0, "abc"→0; calculator: Rs 1,000 − Rs 100 discount at 10% = Rs 90 tax, Rs 990 total; 16% rate on Rs 1,000 = Rs 160 tax). Not verified on a live DB — check on Windows by making a Quick Sale with a 10% tax rate: the summary, confirm modal, receipt and stored total must all show the tax.
25. Silent failures: sale confirm, customer payment, and customer
    create show the user nothing when the API fails (console only).
26. Dashboard "Recent Activity" is hardcoded fake placeholder data;
    two BusinessAlerts cards are static text.
27. Offline mode is advertised on home/pricing but the sync engine is
    never started by any page/component — the feature is inert in UI.

SPEED PASS + MOBILE FRIENDLY — BUILT 17 Nov 2026 (fixes #27 and the
offline-queue PROCESSING gap; plan:
goals/.../files/SAI-Speed-Pass-Plan.md):
(a) Cache-first screens — Dexie schema v2 adds tenant-scoped cache
tables (products, customers, units, categories, recent sales) in
lib/offline/cache/cache-store.js; a CacheBootstrap in the dashboard
layout seeds them after login and re-seeds after a reconnect sync;
Products / Customers / Sales lists paint from cache instantly and
refresh from the API in the background (hooks/useCacheFirstList.js);
product create/edit/delete refresh the cache immediately; logout
(desktop sidebar + the new mobile-menu logout) deletes the whole
local database. The server stays the only source of truth for
stock/khata — the cache is a read accelerator, never a second ledger.
A bounded GET /api/products was added for the cache (PRODUCT_VIEW,
limit clamped to 200).
(b) Offline queue hardening — sync-processor now recovers operations
stuck in PROCESSING > 60s (retry, or FAILED with the reason on the
row; terminal status unified to FAILED, getFailed also counts legacy
FAILED_PERMANENT); the server sync service re-runs a SyncOperation
stuck in PROCESSING > 5 min instead of answering "still processing"
forever. Quick Sale queues the sale into the sync queue when the
browser is offline and confirms with an on-screen "saved on this
device" message; the server re-runs the real createSale on sync and
its rejection lands in FAILED with the server's message preserved.
A sync-status indicator (✓ / ⏳ N pending / ⚠ N failed) sits in the
dashboard header, driven by the queue counts.
(c) Server bounds — GET /api/sales is paginated (default 50, max
200) and returns the light list shape (customer + item count)
instead of every sale with full items+payments. Schema: added
@@index([tenantId, createdAt]) on Customer and
@@index([tenantId, status]) on SyncOperation — these ride the
owner's pending `npx prisma db push` (NOT pushed by Muse).
(d) Mobile pass — dashboard shell hardened against overflow
(min-w-0 flex chain, truncating header title, 44px menu buttons,
nav links py-2.5, mobile logout added); inventory + supplier
tables scroll horizontally with min widths; categories/units page
padding responsive; reports range links wrap; customers/products
headers wrap; Quick Sale cart quantity/unit controls and product
result cards got comfortable touch sizes. Public pages (landing,
pricing, login/register) were audited and were already responsive.
Verification: standalone verify script 33/33 PASS — it RUNS the real
queue/processor/cache code against fake-indexeddb with a stubbed
fetch (stuck-op recovery, server-rejection → FAILED with message,
tenant-isolated cache, logout wipe) plus source assertions;
ESLint: no new problems (two pre-existing react-hooks errors in
untouched code remain: customers page useEffect, ProductEditModal);
`next build` PASS with a dummy DB. NOT verified on a live DB or a
physical phone — owner checks on Windows: offline Quick Sale →
reconnect → sale appears; reject case shows FAILED in the header
indicator; phone-width pass over the dashboard.

## LOW

28. HTTP status hygiene: admin APIs return 400 for 401/403
    (`error.statusCode` vs AuthError's `.status`); register returns
    500 for duplicate-email (409) and weak password; login flattens
    everything to 401; business routes return 400 for expired
    sessions; switch-tenant returns 500 when unauthenticated and can
    report success without switching when tenantId is missing.
29. Customer CSV export doesn't escape commas/quotes/newlines.
30. Sales list API has no pagination (list page caps at last 50).
31. Debug `console.log`s in production: product PATCH route body,
    ProductEditModal, ProductCard, BusinessOverview; sync handlers log
    full sale payloads.
32. Sale discount has no upper bound (can exceed subtotal in storage).
33. Inventory includes deactivated (isActive=false) products, unlike
    POS search; they also trigger low-stock alerts.
34. Reports mix `soldAt` (totals) and item `createdAt` (top products);
    dashboard "today" uses `createdAt` while reports use `soldAt`.
35. Return page per-line "returned" figure can exceed the line's sold
    quantity on multi-line/multi-unit sales (display only).
36. Payment history shows REFUNDED/FAILED/PENDING rows as received;
    `createCustomerPayment` doesn't self-validate (Infinity/cryptic
    errors); NaN opening balances pass validation; customer phones
    have no format check; direct customer create has no duplicate-
    phone check; customers with dues can be deleted without warning.
37. Unit duplicate check is case/space-sensitive ("Kilogram" vs
    "kilogram" coexist); shortCode has no uniqueness check.
38. Admin subscription actions don't validate plan/status; ACTIVE
    with no period end is possible; extendDays is unbounded;
    `completePayment` claims payments non-atomically.
39. Customer search client doesn't URL-encode the query (`&`/`#`
    truncate searches).
40. Reports range buttons never highlight (`report.day` vs `days`).
41. Navbar Features/About anchors are dead on /pricing, /privacy,
    /terms; pricing amounts lack thousand separators; receipt prints
    quantities as money ("x 2.00"); no "Return this sale" link on the
    receipt (the prefill support exists); receipt/customer pages show
    a raw error page for bad IDs (no error.js/not-found.js anywhere).
42. `TenantSwitcher.js` is an empty file and no UI calls
    switch-tenant — multi-shop users cannot switch shops on screen.
    Sidebar logout has no error handling. Billing page fails silently
    to "No subscription yet". Announcement delete gives no feedback.
    Empty-cart "Complete Sale" stays enabled; payment method is
    always recorded CASH (no selector). 4 ESLint errors repo-wide
    (style class). Dead code: empty `lib/sales/calculate-sale.js`,
    unused `components/sales/*` set, `QuickSaleModal`,
    `ProductSelector`.
43. Known/stale (from earlier rounds, unchanged): no rate limiting
    anywhere; xlsx 0.18.5 (CVE-2023-30533); no forgot-password flow;
    no automated tests/CI; Purchases module not built.

## Verified clean in this round
All API routes have session + permission + tenant scoping (except #1);
billing JazzCash hash verification; FIFO khata allocation math;
rebuilt customer ledger equals netKhata; oversell guard aggregation;
unit delete guard; admin self-deactivation guard; session token
handling (hashed, httpOnly, revoked/expired rejected); announcements;
return/cancel APIs; no dead links or missing API targets anywhere
(mechanical sweep of all href/fetch targets against 75 routes).


## Error-handling pass — FIXED 25 Oct 2026 (user-reported)
- Expired subscription no longer crashes the app: resolveTenantContext/authorize accept `allowExpiredSubscription` (default off); dashboard layout renders with an expired banner + Renew button; billing GET/POST use the opt-in so renewal is always reachable; other routes still throw SubscriptionExpiredError (403).
- Friendly error screens added: app/error.js, app/dashboard/error.js (with Billing shortcut), app/admin/error.js, app/not-found.js, shared components/ui/ErrorScreen.jsx (subscription-aware copy).
- API error statuses now honor `error.status` in catch blocks across app/api (46 route files) — register returns real 409/400, login no longer flattens deactivated accounts to 401, admin APIs fixed (.status was ignored), expired session = 401/403 not 400.
- Silent failures fixed with visible messages: Quick Sale confirm (error stays in the modal; empty cart disables Confirm), customer payment form, customer create form; billing page load failure no longer masquerades as "No subscription yet".
- Note: the mechanical status sweep briefly garbled 5 route files (categories/[id], customers/[id], products/[id], suppliers/[id], units/[id]); all 5 were located via splice scans, repaired by hand, and re-verified (per-handler structure counts, brace balance, full build PASS).

## Bug-fix pass — 16 Dec 2026 (owner approved fixing all open items top-down)

All 27 open items from `SAI-Open-Bugs-List-2026-12-16.md` were worked.
Verification: `node scripts/verify-bugfixes-2026-12-16.mjs` 44/44 PASS,
ESLint no new problems (4 pre-existing errors + 3 pre-existing warnings
unchanged), `next build` PASS with dummy DATABASE_URL. NOT live-DB
tested; `prisma generate` engine download is network-blocked in the
sandbox, so the owner must run `npx prisma db push` (which also
regenerates the client) before running this code.

Schema changes riding the pending db push (additive, no data loss):
- `SubscriptionInvoice.planId` (nullable FK to Plan) — purchased plan.
- `SaleItem.unitCost` (nullable Decimal) — cost snapshot per sold unit.

Fixed:
1. Plan-switch: invoice records purchased plan; completePayment applies
   that plan + interval, early-renewal extension preserved; atomic
   conditional claim (also #38). Legacy invoices fall back to old plan.
2. Rate limiting (in-memory sliding window): login 10/15min per IP+email,
   register 5/hr per IP, checkout 10/hr per tenant+IP, imports 10/hr per
   tenant; 429 + Retry-After. RESIDUAL: per-instance on serverless —
   move counters to Redis/DB for a hard global limit.
3. xlsx 0.18.5 removed. New dependency-free `lib/spreadsheet/` reads
   .xlsx (first sheet) + .csv and writes .xlsx; verified against a file
   produced by the old library and vice versa. Legacy .xls no longer
   accepted (import UIs now .xlsx/.csv only).
4. Easypaisa: callback hash enforced when present + hash key configured
   (HMAC-SHA256, timing-safe). RESIDUAL: field/algorithm must be
   confirmed against the merchant guide before go-live, then make the
   hash mandatory; without a hash, unguessable ref + exact amount +
   fresh PENDING still required.
5. #10 plan price drift synced from pricing-config at checkout.
6. #12 khata payments: Serializable + conditional sale claim.
7. #14 stale PENDING payments/invoices canceled after 48h; completion
   of a stale payment refused.
8. #18 profit: SaleItem.unitCost snapshot wins, sale-level discount
   subtracted once per sale; old lines fall back to current prices.
9. #19 stock adjust + sale creation Serializable transactions.
10. #20 product import finite/non-negative validation; update path
    upserts the selling-unit row in a transaction.
11. #21 imports: 1,000-row + 5 MB caps; phone-less customer/supplier
    rows deduped by normalized name; valid rows created in one
    transaction (customer/supplier).
12. #22 products page search + pagination (24/page) over cached catalogue.
13. #26 dashboard Recent Activity + alerts use real sales/payments/
    stock/dues data; static placeholder cards removed.
14. #28 switch-tenant 401/400/403, returns tenant.
15. #29 CSV export quoted/escaped + formula-injection guard + BOM.
16. #31 all production console.logs removed; TEST_ENTITY sync handler
    removed server + client.
17. #32 discount bounded by subtotal in validation + calculator clamp.
18. #33 inventory/low-stock exclude deactivated products.
19. #34 soldAt + shop-local day (Asia/Karachi) for dashboard/reports.
20. #35 returned quantity allocated across same-product lines, capped.
21. #36 payment history status shown, finite validation, phone/email/
    opening-balance validation, duplicate-phone block on create/update,
    delete customer with dues blocked with balance in the error.
22. #37 unit name case/space-insensitive + shortCode uniqueness.
23. #38 admin subscription status/plan validation, extendDays 1-366,
    ACTIVE always has a period end.
24. #39 customer + product search URL-encoded.
25. #40 reports highlight — already fixed earlier, verified.
26. #41 navbar /#anchors, pricing thousand separators, receipt
    quantity formatting + soldAt date, "Return this sale" link.
27. #42 TenantSwitcher UI in header (multi-shop, hard navigation,
    queue preserved), announcement delete confirm/feedback, Quick Sale
    payment-method selector + server allowlist, dead code removed
    (components/sales dead set, QuickSaleModal, ProductSelector,
    lib/sales/calculate-sale.js).

Still open by design (missing features, not bugs): Purchases module,
forgot-password, Staff/Team (deferred), full test suite/CI (standalone
verify script added instead). Owner steps: db push, push + deploy,
offline reconnect + phone walkthrough, cleanup-test-data, Easypaisa
merchant-guide hash confirmation.
