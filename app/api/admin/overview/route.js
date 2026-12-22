import { NextResponse } from "next/server";

import { requireAdminApi } from "@/lib/admin/admin-api";
import { getPlatformOverview } from "@/lib/admin/admin-service";

export async function GET() {
  try {
    await requireAdminApi();

    const overview = await getPlatformOverview();

    return NextResponse.json({
      success: true,

      overview,
    });
  } catch (error) {
    console.error("ADMIN OVERVIEW ERROR", error);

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
