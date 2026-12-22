import { NextResponse } from "next/server";

import { getSessionCookie } from "@/lib/auth/cookies";
import { resolveSession } from "@/lib/auth/auth";

import { authorize } from "@/lib/security/authorize";
import { PERMISSIONS } from "@/lib/security/permissions";

import { findSaleByNumber } from "@/lib/sales/sale-return-service";

export async function GET(request) {
  try {
    const token = await getSessionCookie();

    const session = await resolveSession(token);

    const context = await authorize({
      authenticatedUserId: session.user.id,

      activeTenantId: session.activeTenantId,

      permission: PERMISSIONS.SALE_VIEW,
    });

    const { searchParams } = new URL(request.url);

    const sale = await findSaleByNumber({
      tenantId: context.tenantId,

      number: searchParams.get("number") || "",
    });

    if (!sale) {
      return NextResponse.json(
        {
          success: false,

          message: "No sale found with this Sale ID",
        },
        {
          status: 404,
        },
      );
    }

    return NextResponse.json({
      success: true,

      sale,
    });
  } catch (error) {
    console.error("SALE LOOKUP ERROR", error);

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
