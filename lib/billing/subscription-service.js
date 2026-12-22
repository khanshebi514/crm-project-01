import { randomBytes } from "node:crypto";

import prisma from "@/lib/db/prisma";

import { pricingPlans } from "@/lib/pricing/pricing-config";

import {
  getAppUrl,
  getJazzcashConfig,
  getEasypaisaConfig,
} from "./payment-config";

import { buildJazzcashPayment } from "./jazzcash";

import { buildEasypayPayment } from "./easypaisa";

export function listPlans() {
  return Object.entries(pricingPlans).map(([key, plan]) => ({
    key,

    name: plan.name,

    description: plan.description,

    monthly: plan.pakistan.monthly,

    yearly: plan.pakistan.yearly,

    features: plan.features,
  }));
}

// MEDIUM #14: an abandoned checkout must not stay payable forever
// at an old price/plan. Pending subscription payments expire after
// 48 hours; completing/failing one after that is refused and the
// payment + its open invoice are canceled.
export const PENDING_PAYMENT_TTL_MS = 48 * 60 * 60 * 1000;

export function isStalePendingPayment(payment, now = new Date()) {
  return (
    payment?.status === "PENDING" &&
    now.getTime() - new Date(payment.createdAt).getTime() >
      PENDING_PAYMENT_TTL_MS
  );
}

async function expireStalePendingPayments(now = new Date()) {
  const cutoff = new Date(now.getTime() - PENDING_PAYMENT_TTL_MS);
  const stale = await prisma.subscriptionPayment.findMany({
    where: { status: "PENDING", createdAt: { lt: cutoff } },
    select: { id: true, invoiceId: true },
    take: 200,
  });
  if (!stale.length) return 0;
  await prisma.$transaction([
    prisma.subscriptionPayment.updateMany({
      where: { id: { in: stale.map((x) => x.id) }, status: "PENDING" },
      data: { status: "CANCELED" },
    }),
    prisma.subscriptionInvoice.updateMany({
      where: {
        id: { in: stale.map((x) => x.invoiceId) },
        status: { in: ["OPEN", "DRAFT"] },
      },
      data: { status: "CANCELED" },
    }),
  ]);
  return stale.length;
}

async function getOrCreatePlan(planKey, interval) {
  const config = pricingPlans[planKey];

  if (!config) {
    throw new Error("Unknown plan");
  }

  const code = `${planKey.toUpperCase()}_${interval}`;

  const price =
    interval === "YEARLY" ? config.pakistan.yearly : config.pakistan.monthly;

  const existing = await prisma.plan.findUnique({
    where: {
      code,
    },
  });

  if (existing) {
    // MEDIUM #10: pricing-config is what listPlans()/pricing pages
    // show, so the DB plan charged at checkout must match it. Sync
    // any drift (e.g. an old price edit in the DB) before charging,
    // otherwise shown price and charged price diverge forever.
    const drifted =
      Number(existing.price) !== price ||
      existing.billingInterval !== interval ||
      existing.name !==
        `${config.name} (${interval === "YEARLY" ? "Yearly" : "Monthly"})`;

    if (!drifted) {
      return existing;
    }

    return await prisma.plan.update({
      where: { id: existing.id },
      data: {
        name: `${config.name} (${interval === "YEARLY" ? "Yearly" : "Monthly"})`,
        description: config.description,
        billingInterval: interval,
        price,
        trialDays: config.trialDays ?? 14,
        isActive: true,
        deletedAt: null,
      },
    });
  }

  return await prisma.plan.create({
    data: {
      name: `${config.name} (${interval === "YEARLY" ? "Yearly" : "Monthly"})`,

      code,

      description: config.description,

      billingInterval: interval,

      price,

      trialDays: config.trialDays ?? 14,
    },
  });
}

export async function getCurrentSubscription(tenantId) {
  const subscription = await prisma.subscription.findFirst({
    where: {
      tenantId,
    },

    include: {
      plan: true,
    },

    orderBy: {
      createdAt: "desc",
    },
  });

  return subscription;
}

export async function startCheckout({
  tenantId,
  planKey,
  interval,
  provider,
  email = null,
}) {
  if (!["MONTHLY", "YEARLY"].includes(interval)) {
    throw new Error("Invalid billing interval");
  }

  if (!["jazzcash", "easypaisa"].includes(provider)) {
    throw new Error("Invalid payment provider");
  }

  const jazzcash = provider === "jazzcash" ? getJazzcashConfig() : null;

  const easypaisa = provider === "easypaisa" ? getEasypaisaConfig() : null;

  if (provider === "jazzcash" && !jazzcash) {
    throw new Error("JazzCash is not configured yet");
  }

  if (provider === "easypaisa" && !easypaisa) {
    throw new Error("Easypaisa is not configured yet");
  }

  await expireStalePendingPayments();

  const plan = await getOrCreatePlan(planKey, interval);

  const amount = Number(plan.price);

  let subscription = await getCurrentSubscription(tenantId);

  if (!subscription) {
    subscription = await prisma.subscription.create({
      data: {
        tenantId,

        planId: plan.id,

        status: "TRIALING",
      },

      include: {
        plan: true,
      },
    });
  }

  const stamp = Date.now();

  // Order references must be unguessable: a payment is completed by
  // reference + exact amount, so a predictable reference (a bare
  // timestamp) would let anyone forge a provider callback for someone
  // else's pending payment. 64 bits of randomness make that infeasible.
  const randomPart = randomBytes(8).toString("hex");

  const txnRef =
    provider === "jazzcash"
      ? `T${stamp.toString(36)}${randomPart}`
      : `SAI${randomPart}${stamp.toString(36)}`;

  const invoice = await prisma.subscriptionInvoice.create({
    data: {
      subscriptionId: subscription.id,

      // Plan-switch fix: record what was actually purchased.
      planId: plan.id,

      invoiceNumber: `INV-${stamp}-${randomPart.slice(0, 6)}`,

      status: "OPEN",

      subtotal: amount,

      total: amount,

      amountDue: amount,
    },
  });

  await prisma.subscriptionPayment.create({
    data: {
      invoiceId: invoice.id,

      amount,

      method: "MOBILE_WALLET",

      status: "PENDING",

      reference: `${provider}:${txnRef}`,
    },
  });

  const appUrl = getAppUrl();

  const description = `SAI ${plan.name} subscription`;

  if (provider === "jazzcash") {
    return buildJazzcashPayment({
      config: jazzcash,

      amount,

      txnRefNo: txnRef,

      returnUrl: `${appUrl}/api/billing/callback/jazzcash`,

      description,

      billReference: invoice.invoiceNumber,
    });
  }

  return buildEasypayPayment({
    config: easypaisa,

    amount,

    orderRefNum: txnRef,

    postBackUrl: `${appUrl}/api/billing/callback/easypaisa`,

    email,
  });
}

async function findPendingPayment(provider, ref) {
  return await prisma.subscriptionPayment.findFirst({
    where: {
      reference: `${provider}:${ref}`,

      status: "PENDING",
    },

    include: {
      invoice: {
        include: {
          plan: true,
          subscription: {
            include: {
              plan: true,
            },
          },
        },
      },
    },
  });
}

export async function completePayment({ provider, ref, amount }) {
  const payment = await findPendingPayment(provider, ref);

  if (!payment) {
    return false;
  }

  const now = new Date();

  // MEDIUM #14: refuse (and cancel) a stale abandoned checkout.
  if (isStalePendingPayment(payment, now)) {
    await expireStalePendingPayments(now);
    return false;
  }

  if (!Number.isFinite(Number(amount)) || Number(amount) !== Number(payment.amount)) {
    return false;
  }

  const subscription = payment.invoice.subscription;

  // Plan-switch fix (16 Dec 2026): apply the plan recorded on the
  // invoice at checkout — its identity AND its billing interval.
  // Legacy invoices created before planId existed fall back to the
  // subscription's current plan (previous behaviour).
  const purchasedPlan = payment.invoice.plan ?? subscription.plan;

  // Early renewal must not erase days already paid for (MEDIUM #9):
  // an ACTIVE subscription with time left extends from its current
  // period end; a trial/expired one starts from now. The extension
  // length comes from the PURCHASED plan's interval.
  const periodStart =
    subscription.status === "ACTIVE" &&
    subscription.currentPeriodEnd &&
    subscription.currentPeriodEnd > now
      ? new Date(subscription.currentPeriodEnd)
      : now;

  const periodEnd = new Date(periodStart);

  if (purchasedPlan.billingInterval === "YEARLY") {
    periodEnd.setFullYear(periodEnd.getFullYear() + 1);
  } else {
    periodEnd.setMonth(periodEnd.getMonth() + 1);
  }

  // MEDIUM #38 (atomic claim): claim the payment with a conditional
  // update inside the transaction so two simultaneous callbacks can
  // never both complete (and double-extend) the same payment.
  return await prisma.$transaction(async (tx) => {
    const claimed = await tx.subscriptionPayment.updateMany({
      where: { id: payment.id, status: "PENDING" },
      data: { status: "COMPLETED", paidAt: now },
    });

    if (claimed.count !== 1) {
      return false;
    }

    await tx.subscriptionInvoice.update({
      where: { id: payment.invoice.id },
      data: {
        status: "PAID",
        amountPaid: payment.amount,
        amountDue: 0,
        paidAt: now,
      },
    });

    await tx.subscription.update({
      where: { id: subscription.id },
      data: {
        planId: purchasedPlan.id,
        status: "ACTIVE",
        currentPeriodStart: periodStart,
        currentPeriodEnd: periodEnd,
      },
    });

    return true;
  });
}

export async function failPayment({ provider, ref }) {
  const payment = await findPendingPayment(provider, ref);

  if (!payment) {
    return false;
  }

  const claimed = await prisma.subscriptionPayment.updateMany({
    where: { id: payment.id, status: "PENDING" },
    data: { status: "FAILED" },
  });

  return claimed.count === 1;
}
