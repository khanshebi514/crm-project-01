// Payment provider configuration for subscription billing.
//
// Credentials come from environment variables only — never commit real
// values. See docs/BILLING_SETUP.md for how to get merchant accounts and
// which values go where, and .env.example for the full list.

export function getAppUrl() {
  return (
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.APP_URL ||
    "https://crm-project-01-one.vercel.app"
  );
}

export function getJazzcashConfig() {
  const merchantId = process.env.JAZZCASH_MERCHANT_ID;

  const password = process.env.JAZZCASH_PASSWORD;

  const integritySalt = process.env.JAZZCASH_INTEGRITY_SALT;

  if (!merchantId || !password || !integritySalt) {
    return null;
  }

  const production = process.env.JAZZCASH_ENV === "production";

  return {
    merchantId,

    password,

    integritySalt,

    postUrl: production
      ? "https://payments.jazzcash.com.pk/CustomerPortal/transactionmanagement/merchantform/"
      : "https://sandbox.jazzcash.com.pk/CustomerPortal/transactionmanagement/merchantform/",
  };
}

export function getEasypaisaConfig() {
  const storeId = process.env.EASYPAISA_STORE_ID;

  if (!storeId) {
    return null;
  }

  const production = process.env.EASYPAISA_ENV === "production";

  return {
    storeId,

    hashKey: process.env.EASYPAISA_HASH_KEY || null,

    postUrl: production
      ? "https://easypay.easypaisa.com.pk/easypay/Index.jsf"
      : "https://easypaystg.easypaisa.com.pk/easypay/Index.jsf",
  };
}

export function getConfiguredProviders() {
  return {
    jazzcash: getJazzcashConfig() !== null,

    easypaisa: getEasypaisaConfig() !== null,
  };
}
