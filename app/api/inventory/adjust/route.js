import { NextResponse } from "next/server";

import { getSessionCookie } from "@/lib/auth/cookies";
import { resolveSession } from "@/lib/auth/auth";

import { authorize } from "@/lib/security/authorize";
import { PERMISSIONS } from "@/lib/security/permissions";

import { adjustStock } from "@/lib/inventory/stock-service";

export async function POST(request) {
  try {
    const token = await getSessionCookie();

    const session = await resolveSession(token);

    const context = await authorize({
      authenticatedUserId: session.user.id,

      activeTenantId: session.activeTenantId,

      permission: PERMISSIONS.STOCK_ADJUST,
    });

    const body = await request.json();

    const movement = await adjustStock({
      tenantId: context.tenantId,

      productId: body.productId,

      direction: body.direction,

      quantity: body.quantity,

      notes: body.notes ?? null,

      reference: body.reference ?? null,
    });

    return NextResponse.json({
      success: true,

      movement,
    });
  } catch (error) {
    console.error("ADJUST STOCK ERROR", error);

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
