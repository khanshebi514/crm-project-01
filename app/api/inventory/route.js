import { NextResponse } from "next/server";

import { getSessionCookie } from "@/lib/auth/cookies";
import { resolveSession } from "@/lib/auth/auth";

import { authorize } from "@/lib/security/authorize";
import { PERMISSIONS } from "@/lib/security/permissions";

import {
  getStockBalances,
  getRecentMovements,
} from "@/lib/inventory/stock-service";

export async function GET() {
  try {
    const token = await getSessionCookie();

    const session = await resolveSession(token);

    const context = await authorize({
      authenticatedUserId: session.user.id,

      activeTenantId: session.activeTenantId,

      permission: PERMISSIONS.STOCK_VIEW,
    });

    const items = await getStockBalances(context.tenantId);

    const movements = await getRecentMovements(context.tenantId);

    return NextResponse.json({
      success: true,

      items,

      movements,

      lowStockCount: items.filter((item) => item.isLowStock).length,
    });
  } catch (error) {
    console.error("GET INVENTORY ERROR", error);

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
