import { NextResponse } from "next/server";

import { requireAdminApi } from "@/lib/admin/admin-api";
import { updateSubscriptionAsAdmin } from "@/lib/admin/admin-service";

export async function PATCH(request, { params }) {
  try {
    const context = await requireAdminApi();

    const { id } = await params;

    const body = await request.json();

    const subscription = await updateSubscriptionAsAdmin({
      adminUserId: context.user.id,

      subscriptionId: id,

      planId: body.planId || undefined,

      status: body.status || undefined,

      extendDays:
        body.extendDays === undefined || body.extendDays === null
          ? undefined
          : Number(body.extendDays),
    });

    return NextResponse.json({
      success: true,

      subscription,
    });
  } catch (error) {
    console.error("ADMIN SUBSCRIPTION UPDATE ERROR", error);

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
