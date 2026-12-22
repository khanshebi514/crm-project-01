import { createHmac, timingSafeEqual } from "node:crypto";

// Easypaisa "Easypay" hosted checkout helpers.
//
// The merchant POSTs the customer to the Easypay page with storeId,
// orderRefNum, amount and postBackURL. Easypay posts the result back to
// postBackURL. The optional merchantHashedReq field is only sent when a
// hash key is configured; when it is not, callback handling falls back to
// matching the pending payment by order reference + exact amount (see
// docs/BILLING_SETUP.md — confirm the postback field names and success
// code against the integration guide issued with your merchant account).

// Response codes Easypay uses for a successful payment across guide
// versions. Confirm against your issued guide and adjust here if needed.
export const EASYPAY_SUCCESS_CODES = ["0000", "000", "00", "0"];

export function buildEasypayPayment({
  config,
  amount,
  orderRefNum,
  postBackUrl,
  email,
}) {
  const fields = {
    storeId: config.storeId,

    orderRefNum,

    amount: String(Number(amount)),

    postBackURL: postBackUrl,

    autoRedirect: "1",

    paymentMethod: "MA_PAYMENT_METHOD",
  };

  if (email) {
    fields.emailAddr = email;
  }

  return {
    postUrl: config.postUrl,

    fields,
  };
}

export function readEasypayCallback(fields) {
  const orderRefNum =
    fields.orderRefNum || fields.order_refNum || fields.orderId || null;

  const parsed = fields.amount ? Number(fields.amount) : null;
  const amount = Number.isFinite(parsed) ? parsed : null;

  const responseCode = String(
    fields.responseCode ?? fields.response_code ?? fields.status ?? "",
  );

  return {
    orderRefNum,

    amount,

    success: EASYPAY_SUCCESS_CODES.includes(responseCode),
  };
}

// --- Callback hash verification (bug #4, defensive) -----------------
// RESIDUAL: the exact hash field name / algorithm must be confirmed
// against the merchant-issued Easypay guide before go-live. Until
// then: if a hash key is configured AND the callback carries a hash
// field, it MUST verify (HMAC-SHA256 over sorted key=value pairs,
// hex or base64) or the callback is refused. If no hash field is
// sent, completion still requires the unguessable order reference +
// exact amount match on a fresh PENDING payment. Once the guide is
// confirmed, make the hash mandatory here.
export const EASYPAY_HASH_FIELDS = [
  "merchantHashedResp",
  "merchantHashedReq",
  "hash",
  "secureHash",
  "pp_SecureHash",
];

export function easypayHashPayload(fields) {
  return Object.keys(fields)
    .filter((k) => !EASYPAY_HASH_FIELDS.includes(k))
    .sort()
    .map((k) => `${k}=${fields[k]}`)
    .join("&");
}

export function verifyEasypayCallbackHash(fields, hashKey) {
  const field = EASYPAY_HASH_FIELDS.find((k) => fields[k]);
  if (!field) return { present: false, valid: false };
  if (!hashKey) return { present: true, valid: false };

  const payload = easypayHashPayload(fields);
  const digest = createHmac("sha256", hashKey).update(payload).digest();
  const candidates = [digest.toString("hex"), digest.toString("base64")];
  const given = String(fields[field]).trim();

  const valid = candidates.some((expected) => {
    const a = Buffer.from(expected.toLowerCase());
    const b = Buffer.from(given.toLowerCase());
    return a.length === b.length && timingSafeEqual(a, b);
  });

  return { present: true, valid };
}
