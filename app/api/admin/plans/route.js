import { NextResponse } from "next/server";

import { requireAdminApi } from "@/lib/admin/admin-api";
import { listAdminPlans } from "@/lib/admin/admin-service";

export async function GET() {
  try {
    await requireAdminApi();

    const plans = await listAdminPlans();

    return NextResponse.json({
      success: true,

      plans,
    });
  } catch (error) {
    console.error("ADMIN PLANS ERROR", error);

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
