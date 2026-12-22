# SAI Business Platform

A SaaS business-management platform for shop owners: products, live
inventory, sales (with receipts and khata), customers, suppliers, reports —
plus offline mode with automatic sync, multi-tenant accounts with staff
roles and permissions, and subscriptions paid via **JazzCash** or
**Easypaisa**.

Live: https://crm-project-01-one.vercel.app/

## Features

- **Dashboard** — business overview, quick actions and a real low-stock
  alert driven by live stock movements.
- **Products & Inventory** — stock balances are computed from stock
  movements (purchases, sales, returns, adjustments); low-stock and
  out-of-stock tracking with per-product minimums; manual stock adjustments.
- **Sales** — quick sale with live stock shown per product; sales cannot
  exceed available stock for tracked products; receipts, partial payments
  and customer dues (khata).
- **Customers & Suppliers** — full records with opening balances, customer
  ledger and payments, Excel export.
- **Reports** — 7/30/90-day revenue, collections vs dues, daily chart, top
  products and top customers.
- **Excel import/export** for products and customers.
- **Offline-first** — work offline and sync when back online; the sync API
  is session-secured (an operation only syncs for the signed-in account and
  its active business).
- **Billing** — plan subscriptions (Starter ₨2,000/mo, Business ₨5,000/mo,
  yearly = 10× monthly) paid through JazzCash / Easypay hosted checkout with
  verified callbacks. Setup: [docs/BILLING_SETUP.md](docs/BILLING_SETUP.md).

## Tech stack

Next.js 16 (App Router) · React 19 · Prisma 7 + PostgreSQL · Tailwind
CSS 4 · Dexie (offline IndexedDB) · argon2 password hashing · DB sessions.

## Getting started

```bash
npm install
cp .env.example .env   # set DATABASE_URL and (optionally) payment keys
npx prisma generate
npx prisma migrate deploy   # or db push in development
npm run dev
```

## Scripts

- `npm run dev` — development server
- `npm run build` — `prisma generate && next build`
- `npm run start` — production server
- `npm run lint` — ESLint

## Project layout

- `app/` — pages and API routes (dashboard, auth, billing, public site)
- `lib/` — domain services (`sales`, `inventory`, `suppliers`, `billing`,
  `sync`, `security`, …); API routes stay thin and delegate here
- `components/` — UI by area (dashboard, quick-sale, landing, ui kit)
- `prisma/schema.prisma` — the full data model (~30 models)
- `docs/` — setup guides, including JazzCash/Easypaisa billing
