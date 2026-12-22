import { NextResponse } from "next/server";

import { requireAdminApi } from "@/lib/admin/admin-api";
import {
  createAnnouncement,
  listAnnouncementsForAdmin,
} from "@/lib/admin/announcement-service";

export async function GET() {
  try {
    await requireAdminApi();

    const announcements = await listAnnouncementsForAdmin();

    return NextResponse.json({
      success: true,

      announcements,
    });
  } catch (error) {
    console.error("ADMIN ANNOUNCEMENTS ERROR", error);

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

export async function POST(request) {
  try {
    const context = await requireAdminApi();

    const body = await request.json();

    const announcement = await createAnnouncement({
      adminUserId: context.user.id,

      title: body.title,

      message: body.message,
    });

    return NextResponse.json({
      success: true,

      announcement,
    });
  } catch (error) {
    console.error("ADMIN ANNOUNCEMENT CREATE ERROR", error);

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
