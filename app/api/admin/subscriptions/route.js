import { NextResponse } from "next/server";

import { requireAdminApi } from "@/lib/admin/admin-api";
import { listAdminSubscriptions } from "@/lib/admin/admin-service";

export async function GET() {
  try {
    await requireAdminApi();

    const subscriptions = await listAdminSubscriptions();

    return NextResponse.json({
      success: true,

      subscriptions,
    });
  } catch (error) {
    console.error("ADMIN SUBSCRIPTIONS ERROR", error);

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
