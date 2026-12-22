import prisma from "@/lib/db/prisma";

// Bootstrap platform admins by email.
//
// Any email listed in the PLATFORM_ADMIN_EMAILS environment variable
// (comma-separated) is granted platform-admin access automatically:
// the PlatformAdmin row is created during registration, and created
// on login if it is ever missing (so accounts registered before the
// variable was set are covered too).
//
// A row that already exists is never touched here: if an admin has
// been revoked (isActive false), that revocation sticks — login must
// not silently re-grant it (MEDIUM #13).
//
// Keep this list limited to the software owner's own email addresses —
// anyone who can register with a listed email becomes an admin.

export function getBootstrapAdminEmails() {
  return (process.env.PLATFORM_ADMIN_EMAILS || "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

export function isBootstrapAdminEmail(email) {
  if (!email) {
    return false;
  }

  return getBootstrapAdminEmails().includes(email.trim().toLowerCase());
}

export async function ensurePlatformAdmin(user) {
  if (!user || !isBootstrapAdminEmail(user.email)) {
    return false;
  }

  // MEDIUM #13: only create the row when it is missing. The old
  // upsert re-activated the row on every login (update:
  // { isActive: true }), so a revoked bootstrap admin — isActive set
  // false in the database — was silently re-granted at next login
  // and got admin access back (isPlatformAdmin honours isActive, so
  // the revocation itself was real; login just undid it). An
  // existing row, active or revoked, is now left exactly as it is.
  // The heal case still works: a row removed outright is recreated
  // active, because a missing row is indistinguishable from one
  // never granted. (Two simultaneous first logins can both see
  // "missing" and race the create; the login caller already catches
  // and logs grant failures, and login proceeds, so the worst case
  // is one logged unique-constraint error.)
  const existing = await prisma.platformAdmin.findUnique({
    where: {
      userId: user.id,
    },
  });

  if (existing) {
    return existing.isActive;
  }

  await prisma.platformAdmin.create({
    data: {
      userId: user.id,

      isActive: true,
    },
  });

  return true;
}
