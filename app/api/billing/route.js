import { NextResponse } from "next/server";

import { getSessionCookie } from "@/lib/auth/cookies";
import { resolveSession } from "@/lib/auth/auth";

import { authorize } from "@/lib/security/authorize";
import { PERMISSIONS } from "@/lib/security/permissions";

import {
  listPlans,
  getCurrentSubscription,
  startCheckout,
} from "@/lib/billing/subscription-service";

import { getConfiguredProviders } from "@/lib/billing/payment-config";
import {
  checkRateLimit,
  getClientIp,
  rateLimitResponse,
} from "@/lib/security/rate-limit";

export async function GET() {
  try {
    const token = await getSessionCookie();

    const session = await resolveSession(token);

    const context = await authorize({
      authenticatedUserId: session.user.id,

      activeTenantId: session.activeTenantId,

      permission: PERMISSIONS.BUSINESS_SETTINGS_VIEW,

      // Billing must stay reachable with an expired subscription —
      // it is the only way to renew.
      allowExpiredSubscription: true,
    });

    const subscription = await getCurrentSubscription(context.tenantId);

    return NextResponse.json({
      success: true,

      plans: listPlans(),

      providers: getConfiguredProviders(),

      subscription: subscription
        ? {
            status: subscription.status,

            planName: subscription.plan?.name ?? null,

            currentPeriodEnd: subscription.currentPeriodEnd,

            trialEndsAt: subscription.trialEndsAt,
          }
        : null,
    });
  } catch (error) {
    console.error("GET BILLING ERROR", error);

    return NextResponse.json(
      {
        success: false,

        message: error.message,
      },
      {
        status: error.status || 400,
      },
    );
  }
}

export async function POST(request) {
  try {
    const token = await getSessionCookie();

    const session = await resolveSession(token);

    const context = await authorize({
      authenticatedUserId: session.user.id,

      activeTenantId: session.activeTenantId,

      permission: PERMISSIONS.BUSINESS_SETTINGS_UPDATE,

      allowExpiredSubscription: true,
    });

    const limit = checkRateLimit(
      `checkout:${context.tenantId}:${getClientIp(request)}`,
      { limit: 10, windowMs: 60 * 60 * 1000 },
    );
    if (!limit.allowed) return rateLimitResponse(limit);

    const body = await request.json();

    const checkout = await startCheckout({
      tenantId: context.tenantId,

      planKey: body.planKey,

      interval: body.interval,

      provider: body.provider,

      email: session.user.email ?? null,
    });

    return NextResponse.json({
      success: true,

      checkout,
    });
  } catch (error) {
    console.error("START CHECKOUT ERROR", error);

    return NextResponse.json(
      {
        success: false,

        message: error.message,
      },
      {
        status: 400,
      },
    );
  }
}
