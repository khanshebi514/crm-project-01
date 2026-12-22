import {
  getAppUrl,
  getEasypaisaConfig,
} from "@/lib/billing/payment-config";

import {
  readEasypayCallback,
  verifyEasypayCallbackHash,
} from "@/lib/billing/easypaisa";

import {
  completePayment,
  failPayment,
} from "@/lib/billing/subscription-service";

// Easypay posts the payment result to this URL. A payment is only
// activated when the order reference matches a pending payment AND the
// amount matches it exactly (see docs/BILLING_SETUP.md).
export async function POST(request) {
  const appUrl = getAppUrl();

  const fail = () =>
    Response.redirect(`${appUrl}/dashboard/billing?payment=failed`, 303);

  // Never process callbacks for a provider that is not configured —
  // no pending payment can legitimately exist for it.
  const config = getEasypaisaConfig();
  if (!config) {
    return fail();
  }

  try {
    const form = await request.formData();

    const fields = {};

    for (const [key, value] of form.entries()) {
      fields[key] = String(value);
    }

    // Bug #4: if the callback carries a hash, it must verify
    // against our hash key — a forged/mismatched hash is refused.
    const hashCheck = verifyEasypayCallbackHash(fields, config.hashKey);
    if (hashCheck.present && !hashCheck.valid) {
      return fail();
    }

    const { orderRefNum, amount, success } = readEasypayCallback(fields);

    if (!orderRefNum) {
      return fail();
    }

    if (success && amount !== null) {
      const done = await completePayment({
        provider: "easypaisa",

        ref: orderRefNum,

        amount,
      });

      return Response.redirect(
        `${appUrl}/dashboard/billing?payment=${done ? "success" : "failed"}`,
        303,
      );
    }

    await failPayment({
      provider: "easypaisa",

      ref: orderRefNum,
    });

    return fail();
  } catch (error) {
    console.error("EASYPAISA CALLBACK ERROR", error);

    return fail();
  }
}
