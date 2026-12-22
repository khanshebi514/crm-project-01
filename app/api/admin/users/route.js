import { NextResponse } from "next/server";

import { requireAdminApi } from "@/lib/admin/admin-api";
import { listAdminUsers } from "@/lib/admin/admin-service";

export async function GET(request) {
  try {
    await requireAdminApi();

    const { searchParams } = new URL(request.url);

    const users = await listAdminUsers(searchParams.get("q") || "");

    return NextResponse.json({
      success: true,

      users,
    });
  } catch (error) {
    console.error("ADMIN USERS ERROR", error);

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
