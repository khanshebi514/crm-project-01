import { NextResponse } from "next/server";

import { getSessionCookie } from "@/lib/auth/cookies";
import { resolveSession } from "@/lib/auth/auth";

import { listAnnouncementsForUser } from "@/lib/admin/announcement-service";

export async function GET() {
  try {
    const token = await getSessionCookie();

    const session = await resolveSession(token);

    const announcements = await listAnnouncementsForUser(session.user.id);

    return NextResponse.json({
      success: true,

      announcements,
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,

        message: error.message,

        announcements: [],
      },
      {
        status: error.status || 400,
      },
    );
  }
}
