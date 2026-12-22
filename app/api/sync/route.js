import { getSessionCookie } from "@/lib/auth/cookies";

import { resolveSession } from "@/lib/auth/auth";

import { isAuthError } from "@/lib/auth/auth-errors";

import { processSyncOperation } from "@/lib/sync/sync-service";

import { validateSyncOperation } from "@/lib/sync/sync-validation";

export async function POST(request) {
  try {
    const token = await getSessionCookie();

    const session = await resolveSession(token);

    const body = await request.json();

    validateSyncOperation(body);

    if (
      body.userId !== session.user.id ||
      body.tenantId !== session.activeTenantId
    ) {
      return Response.json(
        {
          success: false,

          message: "Sync operation does not belong to the signed-in session.",
        },

        {
          status: 403,
        },
      );
    }

    const result = await processSyncOperation(body);

    // A non-SYNCED replay (failed / still processing) is a conflict,
    // not a success — clients that only check the HTTP status must
    // treat it as failure too.
    return Response.json(result, {
      status: result.success ? 200 : 409,
    });
  } catch (error) {
    if (isAuthError(error)) {
      return Response.json(
        {
          success: false,

          message: error.message,
        },

        {
          status: error.status,
        },
      );
    }

    return Response.json(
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
