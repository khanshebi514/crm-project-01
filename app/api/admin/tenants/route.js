import { NextResponse } from "next/server";

import { requireAdminApi } from "@/lib/admin/admin-api";
import { listAdminTenants } from "@/lib/admin/admin-service";

export async function GET() {
  try {
    await requireAdminApi();

    const tenants = await listAdminTenants();

    return NextResponse.json({
      success: true,

      tenants,
    });
  } catch (error) {
    console.error("ADMIN TENANTS ERROR", error);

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
