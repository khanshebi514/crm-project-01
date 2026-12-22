import { NextResponse } from "next/server";

import { getSessionCookie } from "@/lib/auth/cookies";

import { resolveSession } from "@/lib/auth/auth";

import { isPlatformAdmin } from "@/lib/auth/route-access";
import prisma from "@/lib/db/prisma";

export async function GET() {
  try {
    const token = await getSessionCookie();

    if (!token) {
      return NextResponse.json({
        authenticated: false,
      });
    }

    const session = await resolveSession(token);

    const admin = await isPlatformAdmin(session.user.id);

    // Shops this user can switch between (TenantSwitcher UI, #42).
    const memberships = await prisma.membership.findMany({
      where: { userId: session.user.id, status: "ACTIVE" },
      include: { tenant: { select: { id: true, name: true } } },
      orderBy: { createdAt: "asc" },
    });

    return NextResponse.json({
      authenticated: true,

      isAdmin: admin,

      user: {
        id: session.user.id,

        email: session.user.email,

        name: session.user.name,
      },

      activeTenantId: session.activeTenantId,

      tenants: memberships.map((m) => ({
        id: m.tenant.id,
        name: m.tenant.name,
        role: m.role,
      })),
    });
  } catch (error) {
    return NextResponse.json(
      {
        authenticated: false,

        message: "Session invalid.",
      },
      {
        status: error.status || 401,
      },
    );
  }
}
