import prisma from "@/lib/db/prisma";

import { routeSyncOperation } from "./sync-router";

// A sync record only sits in PROCESSING while routeSyncOperation runs.
// If the server died mid-flight the row would stay PROCESSING forever
// and every client retry would be told "still being processed" until
// the client gives up and the sale is lost. A PROCESSING record older
// than this is treated as abandoned and the operation is re-run.
const STALE_PROCESSING_MS = 5 * 60 * 1000;

export function isStaleProcessing(record, now = Date.now()) {
  if (!record || record.status !== "PROCESSING") {
    return false;
  }

  const updatedAt = record.updatedAt
    ? new Date(record.updatedAt).getTime()
    : 0;

  return now - updatedAt > STALE_PROCESSING_MS;
}

export async function processSyncOperation({
  operationId,

  tenantId,

  userId,

  entity,

  operation,

  payload,
}) {
  if (!operationId || !tenantId || !userId || !entity || !operation) {
    throw new Error("Invalid sync operation payload");
  }
  const existing = await prisma.syncOperation.findUnique({
    where: {
      operationId,
    },
  });

  if (existing) {
    if (existing.status === "SYNCED") {
      return {
        success: true,

        status: "SYNCED",

        response: existing.response,
      };
    }

    if (isStaleProcessing(existing)) {
      // Abandoned mid-flight — re-run the operation against the same
      // record instead of reporting "still processing" forever.
      return await runSyncOperation(existing.id, {
        entity,

        operation,

        payload,

        tenantId,

        userId,
      });
    }

    // Never report success for a FAILED or still-PROCESSING operation:
    // the offline client would mark its queued copy SYNCED and drop it,
    // silently losing the sale. Report failure so the queue retries
    // (and eventually flags it) instead.
    return {
      success: false,

      status: existing.status,

      message:
        existing.status === "FAILED"
          ? existing.response?.message ||
            "This operation failed on the server."
          : "This operation is still being processed.",

      response: existing.response,
    };
  }

  const syncRecord = await prisma.syncOperation.create({
    data: {
      operationId,

      tenantId,

      userId,

      entity,

      operation,

      status: "PROCESSING",
    },
  });

  return await runSyncOperation(syncRecord.id, {
    entity,

    operation,

    payload,

    tenantId,

    userId,
  });
}

// Runs the routed operation against an existing PROCESSING record and
// settles the record SYNCED / FAILED. Shared by first-time operations
// and by stale-PROCESSING recovery above.
async function runSyncOperation(recordId, operationArgs) {
  try {
    const result = await routeSyncOperation(operationArgs);

    await prisma.syncOperation.update({
      where: {
        id: recordId,
      },

      data: {
        status: "SYNCED",

        response: result,
      },
    });

    return {
      success: true,

      status: "SYNCED",

      result,
    };
  } catch (error) {
    try {
      await prisma.syncOperation.update({
        where: {
          id: recordId,
        },

        data: {
          status: "FAILED",

          response: {
            message: error.message,
          },
        },
      });
    } catch (updateError) {
      console.error("Failed updating sync status", updateError);
    }

    throw error;
  }
}
