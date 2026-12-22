import { NextResponse } from "next/server";

import { getSessionCookie } from "@/lib/auth/cookies";
import { resolveSession } from "@/lib/auth/auth";

import { authorize } from "@/lib/security/authorize";
import { PERMISSIONS } from "@/lib/security/permissions";

import { returnSaleItems } from "@/lib/sales/sale-return-service";

export async function POST(request, { params }) {
  try {
    const token = await getSessionCookie();

    const session = await resolveSession(token);

    const context = await authorize({
      authenticatedUserId: session.user.id,

      activeTenantId: session.activeTenantId,

      permission: PERMISSIONS.SALE_REFUND,
    });

    const { id } = await params;

    const body = await request.json();

    const result = await returnSaleItems({
      tenantId: context.tenantId,

      saleId: id,

      items: body.items ?? [],
    });

    return NextResponse.json({
      success: true,

      sale: result.sale,

      returnedValue: result.returnedValue,

      cashRefund: result.cashRefund,
    });
  } catch (error) {
    console.error("RETURN SALE ITEMS ERROR", error);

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
