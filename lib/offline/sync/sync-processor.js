import {
  shouldRetry,
  isStuckProcessing,
  stuckRecoveryAction,
} from "./retry-manager";

import { syncQueueRepository } from "@/lib/offline/repositories/syncQueue.repository";

import { syncHandlers } from "./handlers";

// Recover operations abandoned in PROCESSING (tab closed / crash /
// power loss mid-sync). Without this they are invisible to
// getPending() forever and the queued sale is silently lost.
// Recovered operations are retried while they have retries left and
// land in FAILED — with the reason on the row — when they do not.
export async function recoverStuckOperations(now = Date.now()) {
  const processing = await syncQueueRepository.getProcessing();

  let recovered = 0;

  for (const operation of processing) {
    if (!isStuckProcessing(operation, now)) {
      continue;
    }

    if (stuckRecoveryAction(operation) === "RETRY") {
      await syncQueueRepository.incrementRetry(operation.id);

      await syncQueueRepository.updateStatus(
        operation.id,

        "PENDING",

        "Recovered after the app closed during sync — will retry.",
      );
    } else {
      await syncQueueRepository.updateStatus(
        operation.id,

        "FAILED",

        "Sync was interrupted and this operation ran out of retries.",
      );
    }

    recovered++;
  }

  return recovered;
}

export async function processSyncQueue() {
  const recovered = await recoverStuckOperations();

  const pendingOperations = await syncQueueRepository.getPending();

  if (pendingOperations.length === 0) {
    return {
      processed: 0,

      recovered,
    };
  }

  let processed = 0;

  for (const operation of pendingOperations) {
    await processOperation(operation);

    processed++;
  }

  return {
    processed,

    recovered,
  };
}

async function processOperation(operation) {
  try {
    await syncQueueRepository.updateStatus(
      operation.id,

      "PROCESSING",
    );

    const handler = syncHandlers[operation.entity];

    if (!handler) {
      throw new Error(`No sync handler found for ${operation.entity}`);
    }

    await handler(operation);

    await syncQueueRepository.updateStatus(
      operation.id,

      "SYNCED",

      null,
    );
  } catch (error) {
    console.error(
      "Sync failed:",

      operation.id,

      error,
    );

    if (shouldRetry(operation)) {
      await syncQueueRepository.incrementRetry(operation.id);

      await syncQueueRepository.updateStatus(
        operation.id,

        "PENDING",

        error.message,
      );
    } else {
      // Server wins: keep the server's own message on the row so the
      // sync-status indicator / queue view can show the user exactly
      // why this sale did not go through — never drop it silently.
      await syncQueueRepository.updateStatus(
        operation.id,

        "FAILED",

        error.message,
      );
    }
  }
}
