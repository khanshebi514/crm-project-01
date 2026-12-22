import { NextResponse } from "next/server";

import { getSessionCookie } from "@/lib/auth/cookies";
import { resolveSession } from "@/lib/auth/auth";

import { authorize } from "@/lib/security/authorize";
import { PERMISSIONS } from "@/lib/security/permissions";

import prisma from "@/lib/db/prisma";

import { getCustomerNetKhataMap } from "@/lib/customers/customer-balance";

export async function GET(request) {
  try {
    const token = await getSessionCookie();

    const session = await resolveSession(token);

    const context = await authorize({
      authenticatedUserId: session.user.id,

      activeTenantId: session.activeTenantId,

      permission: PERMISSIONS.CUSTOMER_VIEW,
    });

    const { searchParams } = new URL(request.url);

    const query = searchParams.get("q") || "";

    if (!query.trim()) {
      return NextResponse.json({
        success: true,

        customers: [],
      });
    }

    const customers = await prisma.customer.findMany({
      where: {
        tenantId: context.tenantId,

        deletedAt: null,

        OR: [
          {
            name: {
              contains: query.trim(),
              mode: "insensitive",
            },
          },

          {
            phone: {
              contains: query.trim(),
              mode: "insensitive",
            },
          },
        ],
      },

      select: {
        id: true,

        name: true,

        phone: true,

        openingBalance: true,
      },

      take: 10,

      orderBy: {
        name: "asc",
      },
    });

    const khataMap = await getCustomerNetKhataMap(
      context.tenantId,
      customers.map((customer) => customer.id),
    );

    return NextResponse.json({
      success: true,

      customers: customers.map((customer) => ({
        ...customer,

        openingBalance: Number(customer.openingBalance),

        netKhata: khataMap.get(customer.id)?.netKhata ?? 0,
      })),
    });
  } catch (error) {
    console.error("CUSTOMER SEARCH ERROR", error);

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
