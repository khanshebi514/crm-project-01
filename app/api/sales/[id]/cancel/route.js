import { NextResponse } from "next/server";

import { getSessionCookie } from "@/lib/auth/cookies";
import { resolveSession } from "@/lib/auth/auth";

import { authorize } from "@/lib/security/authorize";
import { PERMISSIONS } from "@/lib/security/permissions";

import { reverseSale } from "@/lib/sales/sale-return-service";

export async function POST(request, { params }) {
  try {
    const token = await getSessionCookie();

    const session = await resolveSession(token);

    const context = await authorize({
      authenticatedUserId: session.user.id,

      activeTenantId: session.activeTenantId,

      permission: PERMISSIONS.SALE_CANCEL,
    });

    const { id } = await params;

    const sale = await reverseSale({
      tenantId: context.tenantId,

      saleId: id,

      mode: "CANCEL",
    });

    return NextResponse.json({
      success: true,

      sale,
    });
  } catch (error) {
    console.error("CANCEL SALE ERROR", error);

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
