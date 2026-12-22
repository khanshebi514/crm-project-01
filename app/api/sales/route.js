import { NextResponse } from "next/server";

import { getSessionCookie } from "@/lib/auth/cookies";

import { resolveSession } from "@/lib/auth/auth";

import { authorize } from "@/lib/security/authorize";

import { PERMISSIONS } from "@/lib/security/permissions";

import { createSale } from "@/lib/sales/sale-service";

import prisma from "@/lib/db/prisma";

export async function POST(request) {
  try {
    const token = await getSessionCookie();

    const session = await resolveSession(token);

    const context = await authorize({
      authenticatedUserId: session.user.id,

      activeTenantId: session.activeTenantId,

      permission: PERMISSIONS.SALE_CREATE,
    });

    const body = await request.json();

    const sale = await createSale({
      tenantId: context.tenantId,

      userId: session.user.id,

      customerId: body.customerId ?? null,

      items: body.items,

      discount: body.discount ?? 0,

      tax: body.tax ?? 0,

      paidAmount: body.paidAmount ?? 0,

      paymentMethod: body.paymentMethod ?? "CASH",

      soldAt: body.soldAt ?? null,
    });

    return NextResponse.json({
      success: true,

      sale,
    });
  } catch (error) {
    console.error("CREATE SALE ERROR", error);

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

export async function GET(request) {
  try {
    const token = await getSessionCookie();

    const session = await resolveSession(token);

    const context = await authorize({
      authenticatedUserId: session.user.id,

      activeTenantId: session.activeTenantId,

      permission: PERMISSIONS.SALE_VIEW,
    });

    // Bounded (Speed Pass): this used to return EVERY sale with full
    // items + payments. It now pages (default 50, max 200) and returns
    // the light list shape the sales screens render — customer name
    // and item count, not every line item.
    const { searchParams } = new URL(request.url);

    const page = Math.max(1, Number(searchParams.get("page")) || 1);

    const limit = Math.min(
      200,

      Math.max(1, Number(searchParams.get("limit")) || 50),
    );

    const [sales, total] = await Promise.all([
      prisma.sale.findMany({
        where: {
          tenantId: context.tenantId,
        },

        orderBy: {
          createdAt: "desc",
        },

        skip: (page - 1) * limit,

        take: limit,

        include: {
          customer: true,

          _count: {
            select: {
              items: true,
            },
          },
        },
      }),

      prisma.sale.count({
        where: {
          tenantId: context.tenantId,
        },
      }),
    ]);

    return NextResponse.json({
      success: true,

      sales,

      total,

      page,

      limit,
    });
  } catch (error) {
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
