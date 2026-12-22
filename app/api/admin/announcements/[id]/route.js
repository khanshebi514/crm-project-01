import { NextResponse } from "next/server";

import { requireAdminApi } from "@/lib/admin/admin-api";
import { deleteAnnouncement } from "@/lib/admin/announcement-service";

export async function DELETE(request, { params }) {
  try {
    const context = await requireAdminApi();

    const { id } = await params;

    await deleteAnnouncement({
      adminUserId: context.user.id,

      announcementId: id,
    });

    return NextResponse.json({
      success: true,
    });
  } catch (error) {
    console.error("ADMIN ANNOUNCEMENT DELETE ERROR", error);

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
