import { NextResponse } from "next/server";

import { getSessionCookie } from "@/lib/auth/cookies";
import { resolveSession } from "@/lib/auth/auth";

import { authorize } from "@/lib/security/authorize";
import { PERMISSIONS } from "@/lib/security/permissions";

import { getSalesReport } from "@/lib/reports/report-query";

export async function GET(request) {
  try {
    const token = await getSessionCookie();

    const session = await resolveSession(token);

    const context = await authorize({
      authenticatedUserId: session.user.id,

      activeTenantId: session.activeTenantId,

      permission: PERMISSIONS.REPORT_VIEW,
    });

    const { searchParams } = new URL(request.url);

    const report = await getSalesReport(
      context.tenantId,
      Number(searchParams.get("days")) || 30,
      // Optional IANA zone (e.g. ?timezone=Asia/Karachi); unknown or
      // missing values fall back to the shop default in getSalesReport.
      searchParams.get("timezone"),
    );

    return NextResponse.json({
      success: true,

      report,
    });
  } catch (error) {
    console.error("GET REPORT ERROR", error);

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
