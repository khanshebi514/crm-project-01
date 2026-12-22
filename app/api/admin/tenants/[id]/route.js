import { NextResponse } from "next/server";

import { requireAdminApi } from "@/lib/admin/admin-api";
import { setTenantActiveAsAdmin } from "@/lib/admin/admin-service";

export async function PATCH(request, { params }) {
  try {
    const context = await requireAdminApi();

    const { id } = await params;

    const body = await request.json();

    if (typeof body.isActive !== "boolean") {
      throw new Error("isActive (true/false) is required");
    }

    const tenant = await setTenantActiveAsAdmin({
      adminUserId: context.user.id,

      tenantId: id,

      isActive: body.isActive,
    });

    return NextResponse.json({
      success: true,

      tenant: {
        id: tenant.id,

        isActive: tenant.isActive,
      },
    });
  } catch (error) {
    console.error("ADMIN TENANT UPDATE ERROR", error);

    return NextResponse.json(
      {
        success: false,

        message: error.message,
      },
      {
        status: (error.status || error.statusCode || 400),
      },
    );
  }
}
