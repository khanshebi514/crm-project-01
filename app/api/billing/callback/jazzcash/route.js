import { getJazzcashConfig, getAppUrl } from "@/lib/billing/payment-config";

import { verifyJazzcashCallback } from "@/lib/billing/jazzcash";

import {
  completePayment,
  failPayment,
} from "@/lib/billing/subscription-service";

// JazzCash posts the payment result to this URL (it is also the customer's
// return URL). The result is only trusted after the pp_SecureHash verifies
// against our Integrity Salt.
export async function POST(request) {
  const appUrl = getAppUrl();

  const fail = () =>
    Response.redirect(`${appUrl}/dashboard/billing?payment=failed`, 303);

  try {
    const form = await request.formData();

    const fields = {};

    for (const [key, value] of form.entries()) {
      fields[key] = String(value);
    }

    const config = getJazzcashConfig();

    if (!config) {
      return fail();
    }

    if (!verifyJazzcashCallback(fields, config.integritySalt)) {
      return fail();
    }

    const ref = fields.pp_TxnRefNo;

    // JazzCash amounts arrive in paisa.
    const amount = Number(fields.pp_Amount) / 100;

    if (fields.pp_ResponseCode === "000") {
      const done = await completePayment({
        provider: "jazzcash",

        ref,

        amount,
      });

      return Response.redirect(
        `${appUrl}/dashboard/billing?payment=${done ? "success" : "failed"}`,
        303,
      );
    }

    await failPayment({
      provider: "jazzcash",

      ref,
    });

    return fail();
  } catch (error) {
    console.error("JAZZCASH CALLBACK ERROR", error);

    return fail();
  }
}
