import { getSessionCookie } from "@/lib/auth/cookies";

import { requireAdmin } from "@/lib/auth/route-access";

// Shared guard for /api/admin/* routes: resolves the session and makes
// sure the caller is an active platform admin. Throws AuthError (401) or
// a plain Error (403) — routes convert both into a JSON response.
export async function requireAdminApi() {
  const token = await getSessionCookie();

  const context = await requireAdmin(token);

  return context;
}
