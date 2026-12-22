# Subscription Billing Setup — JazzCash & Easypaisa

SAI's subscription billing is fully coded: a shop owner picks a plan on
**Dashboard → Billing**, pays on the JazzCash or Easypay hosted page, and the
subscription activates automatically when the payment is confirmed.

What is **not** code is the merchant accounts themselves — those are issued
by JazzCash / Easypaisa to the business owner after an application. This
document lists exactly what to get and where to put it.

## How it works

1. Owner clicks **Pay with JazzCash / Easypaisa** on `/dashboard/billing`.
2. `POST /api/billing` creates a pending invoice + payment and returns the
   signed gateway form; the browser is sent to the gateway's hosted page.
3. The customer pays with their mobile account.
4. The gateway posts the result back:
   - JazzCash → `POST /api/billing/callback/jazzcash`
   - Easypaisa → `POST /api/billing/callback/easypaisa`
5. On a verified success the payment is marked COMPLETED, the invoice PAID,
   and the subscription becomes ACTIVE for one month / one year.

Prices come from `lib/pricing/pricing-config.js` (Starter ₨2,000/mo,
Business ₨5,000/mo; yearly = 10× monthly). Plan records are created in the
database automatically on first checkout.

## 1. JazzCash merchant account

Apply at the JazzCash business portal / through a JazzCash business
representative. You will typically need: CNIC, NTN, business bank account,
and business proof (sole-proprietor letter or registration). Ask explicitly
for **sandbox credentials** as well as live ones.

You will receive:

- Merchant ID (e.g. `MCxxxxx`)
- Password
- Integrity Salt (hash key)

Set in the server environment (Vercel → Project → Settings → Environment
Variables):

```
JAZZCASH_MERCHANT_ID=...
JAZZCASH_PASSWORD=...
JAZZCASH_INTEGRITY_SALT=...
JAZZCASH_ENV=sandbox        # change to production when live
NEXT_PUBLIC_APP_URL=https://crm-project-01-one.vercel.app
```

In the JazzCash merchant portal, set the return URL to:

```
https://crm-project-01-one.vercel.app/api/billing/callback/jazzcash
```

Security note: JazzCash results are only trusted after the `pp_SecureHash`
is re-computed with your Integrity Salt and matches (HMAC-SHA256 over the
pp_* fields, alphabetical by field name, values joined with `&`, salt
prepended — implemented in `lib/billing/jazzcash.js`).

## 2. Easypaisa (Easypay) merchant account

Apply via easypaisa business onboarding (Telenor Microfinance Bank). You
will typically need: CNIC, NTN, business bank account, signed agreement.
Approval commonly takes 1–3 weeks. Ask explicitly for **staging
credentials** — they are not issued automatically.

You will receive a **Store ID** (and optionally a hash key). Set:

```
EASYPAISA_STORE_ID=...
EASYPAISA_HASH_KEY=...      # optional
EASYPAISA_ENV=staging       # change to production when live
```

In the Easypay merchant portal, set the post-back URL to:

```
https://crm-project-01-one.vercel.app/api/billing/callback/easypaisa
```

**Important:** Easypay has shipped several integration-guide versions with
different postback field names and hash schemes. Before going live:

1. Take the integration guide version issued with *your* account.
2. Confirm the postback field names for order reference / amount / response
   code and the success code value.
3. If they differ, adjust the small mapping in `lib/billing/easypaisa.js`
   (`readEasypayCallback` + `EASYPAY_SUCCESS_CODES`) — that file is the
   single place that knows these details.

Until the hash scheme from your issued guide is wired in, an Easypay
payment is activated only when the returned order reference matches a
pending payment **and the amount matches exactly**. Treat the first live
transactions as monitored: reconcile them in the Easypay portal against
Dashboard → Billing.

## 3. Testing checklist

- [ ] Sandbox/staging credentials in the Vercel **Preview** environment.
- [ ] Test payment completes and returns to Billing with the green success
      banner; subscription shows ACTIVE with the right period end.
- [ ] A cancelled/failed payment returns with the red banner and the
      subscription does **not** activate.
- [ ] Switch env vars to production values, redeploy, repeat with a small
      real payment (cheapest plan), then refund from the gateway portal if
      needed.

## Alternative: an aggregator

If direct merchant onboarding is slow, aggregators such as PayFast or
Safepay offer one integration covering JazzCash + Easypaisa + cards. The
checkout/callback structure in `lib/billing/` is provider-based, so adding
an aggregator later means adding one provider module — the subscription
activation logic does not change.


## Callback security (Easypay)

Order references are random and unguessable, amounts must match a
PENDING payment exactly, and callbacks are ignored unless the provider
is configured. The basic Easypay hosted flow does not sign its
postback; if your merchant guide includes a response-hash check,
enforce it in `lib/billing/easypaisa.js` (`readEasypayCallback`)
before going live.
