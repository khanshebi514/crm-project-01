import prisma from "@/lib/db/prisma";

import { logAdminAction } from "./admin-service";

// Platform announcements: written once by the admin, shown as a banner
// inside every user's dashboard until they dismiss it (or the admin
// deletes it). This is the in-app notification channel — email/SMS
// broadcasts would need an email provider, which is not connected yet.

export async function createAnnouncement({ adminUserId, title, message }) {
  const cleanTitle = (title || "").trim();

  const cleanMessage = (message || "").trim();

  if (!cleanTitle || !cleanMessage) {
    throw new Error("Title and message are both required");
  }

  const announcement = await prisma.announcement.create({
    data: {
      title: cleanTitle,

      message: cleanMessage,

      createdById: adminUserId,
    },
  });

  await logAdminAction({
    adminUserId,

    action: "CREATE",

    entityType: "Announcement",

    entityId: announcement.id,

    description: `Announcement sent: ${cleanTitle}`,
  });

  return announcement;
}

export async function listAnnouncementsForAdmin() {
  const announcements = await prisma.announcement.findMany({
    orderBy: {
      createdAt: "desc",
    },

    take: 100,

    include: {
      createdBy: {
        select: {
          email: true,
        },
      },

      _count: {
        select: {
          dismissals: true,
        },
      },
    },
  });

  return announcements.map((a) => ({
    id: a.id,

    title: a.title,

    message: a.message,

    isActive: a.isActive,

    createdByEmail: a.createdBy.email,

    dismissedBy: a._count.dismissals,

    createdAt: a.createdAt,
  }));
}

export async function deleteAnnouncement({ adminUserId, announcementId }) {
  await prisma.announcement.delete({
    where: {
      id: announcementId,
    },
  });

  await logAdminAction({
    adminUserId,

    action: "DELETE",

    entityType: "Announcement",

    entityId: announcementId,

    description: "Announcement deleted",
  });
}

export async function listAnnouncementsForUser(userId) {
  const announcements = await prisma.announcement.findMany({
    where: {
      isActive: true,

      dismissals: {
        none: {
          userId,
        },
      },
    },

    orderBy: {
      createdAt: "desc",
    },

    take: 3,

    select: {
      id: true,

      title: true,

      message: true,

      createdAt: true,
    },
  });

  return announcements;
}

export async function dismissAnnouncement({ userId, announcementId }) {
  await prisma.announcementDismissal.upsert({
    where: {
      announcementId_userId: {
        announcementId,

        userId,
      },
    },

    create: {
      announcementId,

      userId,
    },

    update: {},
  });
}
