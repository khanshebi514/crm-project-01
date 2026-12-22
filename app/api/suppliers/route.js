import { NextResponse } from "next/server";

import { getSessionCookie } from "@/lib/auth/cookies";
import { resolveSession } from "@/lib/auth/auth";

import { authorize } from "@/lib/security/authorize";
import { PERMISSIONS } from "@/lib/security/permissions";

import { createSupplier, getSuppliers } from "@/lib/suppliers/supplier-service";

export async function POST(request) {
  try {
    const token = await getSessionCookie();

    const session = await resolveSession(token);

    const context = await authorize({
      authenticatedUserId: session.user.id,

      activeTenantId: session.activeTenantId,

      permission: PERMISSIONS.SUPPLIER_CREATE,
    });

    const body = await request.json();

    const supplier = await createSupplier({
      tenantId: context.tenantId,

      name: body.name,

      phone: body.phone ?? null,

      email: body.email || null,

      openingBalance: body.openingBalance ?? 0,
    });

    return NextResponse.json({
      success: true,

      supplier,
    });
  } catch (error) {
    console.error("CREATE SUPPLIER ERROR", error);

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

export async function GET() {
  try {
    const token = await getSessionCookie();

    const session = await resolveSession(token);

    const context = await authorize({
      authenticatedUserId: session.user.id,

      activeTenantId: session.activeTenantId,

      permission: PERMISSIONS.SUPPLIER_VIEW,
    });

    const suppliers = await getSuppliers(context.tenantId);

    return NextResponse.json({
      success: true,

      suppliers,
    });
  } catch (error) {
    console.error("GET SUPPLIERS ERROR", error);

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
