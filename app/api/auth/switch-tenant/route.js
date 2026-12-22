import { NextResponse } from "next/server";

import prisma from "@/lib/db/prisma";

import { getSessionCookie } from "@/lib/auth/cookies";

import { getSessionByToken } from "@/lib/auth/session";

// LOW #28 fix (16 Dec 2026): unauthenticated -> 401 (was 500 via a
// null-session crash), missing tenantId -> 400 (was a false success
// path), non-member -> 403. Also returns the tenant so the
// TenantSwitcher UI can show the active shop.
export async function POST(request) {
  try {
    const token = await getSessionCookie();

    const session = token ? await getSessionByToken(token) : null;

    if (!session) {
      return NextResponse.json(
        { success: false, message: "Please log in first." },
        { status: 401 },
      );
    }

    const body = await request.json().catch(() => ({}));

    const tenantId = body?.tenantId;

    if (!tenantId || typeof tenantId !== "string") {
      return NextResponse.json(
        { success: false, message: "tenantId is required." },
        { status: 400 },
      );
    }

    const membership = await prisma.membership.findFirst({
      where: {
        userId: session.userId,
        tenantId,
        status: "ACTIVE",
      },
      include: { tenant: { select: { id: true, name: true } } },
    });

    if (!membership) {
      return NextResponse.json(
        { success: false, message: "Tenant access denied." },
        { status: 403 },
      );
    }

    await prisma.authSession.update({
      where: { id: session.id },
      data: { activeTenantId: tenantId },
    });

    return NextResponse.json({
      success: true,
      message: "Tenant switched successfully.",
      tenant: membership.tenant,
    });
  } catch (error) {
    console.error("TENANT SWITCH ERROR:", error);

    return NextResponse.json(
      { success: false, message: "Tenant switch failed." },
      { status: error.status || 500 },
    );
  }
}
