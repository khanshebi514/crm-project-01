// Queue a sale into the offline sync queue (Speed Pass).
//
// Used when the browser is offline at confirm time: the sale payload is
// stored in the Dexie sync queue as a SALE / CREATE operation and the
// existing sync engine posts it to /api/sync when the connection comes
// back. The server re-runs the real createSale then — stock, khata and
// subscription checks all still happen server-side, and if the server
// rejects it the operation lands in FAILED with the server's message
// preserved (server wins, loudly — never a silent local "sale").

import { syncQueueRepository } from "./repositories/syncQueue.repository";

import { getClientSession } from "./cache/client-session";

import { startSync } from "./sync/sync-engine";

export async function queueSaleForSync(payload) {
  const session = await getClientSession();

  if (!session?.userId || !session?.tenantId) {
    throw new Error(
      "You appear to be offline and your session could not be verified. Please reconnect and try again.",
    );
  }

  const operationId =
    typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : `sale-${Date.now()}-${Math.random().toString(36).slice(2)}`;

  await syncQueueRepository.add({
    id: operationId,

    entity: "SALE",

    operation: "CREATE",

    tenantId: session.tenantId,

    userId: session.userId,

    payload: JSON.stringify(payload),
  });

  return operationId;
}

// True when the browser reports no connection, or when a fetch died
// with a network-level TypeError (server unreachable). HTTP error
// responses are NOT offline — those carry a real server message.
export function isOfflineError(error) {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return true;
  }

  return error instanceof TypeError;
}

// Kick the sync engine (used right after queueing when a connection
// seems present, and by the online listener).
export function triggerSync() {
  return startSync();
}
