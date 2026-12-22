import crypto from "crypto";

// JazzCash hosted checkout (Merchant Gateway) helpers.
//
// Secure hash, per the JazzCash integration guide: take every pp_* field
// with a non-empty value, sort field names in ascending ASCII order, join
// the VALUES with "&", prepend the Integrity Salt with "&", and compute
// HMAC-SHA256 using the Integrity Salt as the key. Output is uppercase hex.

// Format a date the way JazzCash expects (YYYYMMDDHHMMSS), in Pakistan time.
export function jazzcashDateTime(date = new Date()) {
  const pkt = new Date(date.getTime() + 5 * 60 * 60 * 1000);

  const pad = (n) => String(n).padStart(2, "0");

  return (
    `${pkt.getUTCFullYear()}${pad(pkt.getUTCMonth() + 1)}${pad(pkt.getUTCDate())}` +
    `${pad(pkt.getUTCHours())}${pad(pkt.getUTCMinutes())}${pad(pkt.getUTCSeconds())}`
  );
}

export function jazzcashSecureHash(fields, integritySalt) {
  const keys = Object.keys(fields)
    .filter(
      (key) =>
        key.startsWith("pp_") &&
        key !== "pp_SecureHash" &&
        fields[key] !== "" &&
        fields[key] !== null &&
        fields[key] !== undefined,
    )
    .sort();

  const message =
    integritySalt + "&" + keys.map((key) => String(fields[key])).join("&");

  return crypto
    .createHmac("sha256", integritySalt)
    .update(message)
    .digest("hex")
    .toUpperCase();
}

export function buildJazzcashPayment({
  config,
  amount,
  txnRefNo,
  returnUrl,
  description,
  billReference,
}) {
  const now = new Date();

  const expiry = new Date(now.getTime() + 24 * 60 * 60 * 1000);

  const fields = {
    pp_Version: "1.1",

    pp_TxnType: "MPAY",

    pp_Language: "EN",

    pp_MerchantID: config.merchantId,

    pp_Password: config.password,

    pp_TxnRefNo: txnRefNo,

    // JazzCash takes the amount in paisa (PKR x 100), as an integer string.
    pp_Amount: String(Math.round(Number(amount) * 100)),

    pp_TxnCurrency: "PKR",

    pp_TxnDateTime: jazzcashDateTime(now),

    pp_TxnExpiryDateTime: jazzcashDateTime(expiry),

    pp_BillReference: billReference,

    pp_Description: description,

    pp_ReturnURL: returnUrl,
  };

  fields.pp_SecureHash = jazzcashSecureHash(fields, config.integritySalt);

  return {
    postUrl: config.postUrl,

    fields,
  };
}

export function verifyJazzcashCallback(fields, integritySalt) {
  const received = fields.pp_SecureHash;

  if (!received) {
    return false;
  }

  const expected = jazzcashSecureHash(fields, integritySalt);

  const a = Buffer.from(String(received).toUpperCase());

  const b = Buffer.from(expected);

  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
