// Platform admin manager — the SAI owner's control script.
//
// The admin panel (/admin) is protected by a PlatformAdmin row in the
// database. This script grants or revokes that access by email.
//
// Usage (DATABASE_URL must point at your database):
//   node scripts/make-admin.mjs --email you@example.com   # make admin
//   node scripts/make-admin.mjs --list                    # list admins
//   node scripts/make-admin.mjs --remove you@example.com  # revoke
//
// The person must already have a registered account (sign up on the
// site first), then run this once. After that they can open /admin.

import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

function argValue(flag) {
  const index = process.argv.indexOf(flag);

  return index >= 0 ? process.argv[index + 1] : null;
}

async function main() {
  if (process.argv.includes("--list")) {
    const admins = await prisma.platformAdmin.findMany({
      include: {
        user: {
          select: {
            email: true,
            name: true,
          },
        },
      },
    });

    if (!admins.length) {
      console.log("No platform admins yet.");
    }

    admins.forEach((admin) => {
      console.log(
        `${admin.user.email} (${admin.user.name || "no name"}) — ${admin.isActive ? "ACTIVE" : "INACTIVE"}`,
      );
    });

    return;
  }

  const removeEmail = argValue("--remove");

  if (removeEmail) {
    const user = await prisma.user.findUnique({
      where: {
        email: removeEmail,
      },
    });

    if (!user) {
      console.log(`No registered user with email ${removeEmail}`);
      return;
    }

    await prisma.platformAdmin.updateMany({
      where: {
        userId: user.id,
      },

      data: {
        isActive: false,
      },
    });

    console.log(`Platform admin REVOKED for ${removeEmail}`);
    return;
  }

  const email = argValue("--email");

  if (!email) {
    console.log(
      "Usage: node scripts/make-admin.mjs --email <registered-email> | --list | --remove <email>",
    );
    return;
  }

  const user = await prisma.user.findUnique({
    where: {
      email,
    },
  });

  if (!user) {
    console.log(
      `No registered user with email ${email}. Register on the site first, then run this again.`,
    );
    return;
  }

  await prisma.platformAdmin.upsert({
    where: {
      userId: user.id,
    },

    create: {
      userId: user.id,

      isActive: true,
    },

    update: {
      isActive: true,
    },
  });

  console.log(`Platform admin GRANTED to ${email}. They can now open /admin.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
