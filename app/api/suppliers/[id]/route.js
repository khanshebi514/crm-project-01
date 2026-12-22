import { NextResponse } from "next/server";

import { getSessionCookie } from "@/lib/auth/cookies";
import { resolveSession } from "@/lib/auth/auth";

import { authorize } from "@/lib/security/authorize";
import { PERMISSIONS } from "@/lib/security/permissions";

import {
  getSupplierById,
  updateSupplier,
  deleteSupplier,
} from "@/lib/suppliers/supplier-service";

export async function GET(request, { params }) {
  try {
    const token = await getSessionCookie();

    const session = await resolveSession(token);

    const context = await authorize({
      authenticatedUserId: session.user.id,

      activeTenantId: session.activeTenantId,

      permission: PERMISSIONS.SUPPLIER_VIEW,
    });

    const { id } = await params;

    const supplier = await getSupplierById({
      tenantId: context.tenantId,

      supplierId: id,
    });

    return NextResponse.json({
      success: true,

      supplier,
    });
  } catch (error) {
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

export async function PATCH(request, { params }) {
  try {
    const token = await getSessionCookie();

    const session = await resolveSession(token);

    const context = await authorize({
      authenticatedUserId: session.user.id,

      activeTenantId: session.activeTenantId,

      permission: PERMISSIONS.SUPPLIER_UPDATE,
    });

    const body = await request.json();

    const { id } = await params;

    const supplier = await updateSupplier({
      tenantId: context.tenantId,

      supplierId: id,

      name: body.name,

      phone: body.phone ?? null,

      email: body.email || null,

      isActive: body.isActive,
    });

    return NextResponse.json({
      success: true,

      supplier,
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

export async function DELETE(request, { params }) {
  try {
    const token = await getSessionCookie();

    const session = await resolveSession(token);

    const context = await authorize({
      authenticatedUserId: session.user.id,

      activeTenantId: session.activeTenantId,

      permission: PERMISSIONS.SUPPLIER_DELETE,
    });

    const { id } = await params;

    await deleteSupplier({
      tenantId: context.tenantId,

      supplierId: id,
    });

    return NextResponse.json({
      success: true,
    });
  } catch (error) {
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
