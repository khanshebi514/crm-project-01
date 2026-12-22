import { NextResponse } from "next/server";

import { getSessionCookie } from "@/lib/auth/cookies";
import { resolveSession } from "@/lib/auth/auth";

import { dismissAnnouncement } from "@/lib/admin/announcement-service";

export async function POST(request, { params }) {
  try {
    const token = await getSessionCookie();

    const session = await resolveSession(token);

    const { id } = await params;

    await dismissAnnouncement({
      userId: session.user.id,

      announcementId: id,
    });

    return NextResponse.json({
      success: true,
    });
  } catch (error) {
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
