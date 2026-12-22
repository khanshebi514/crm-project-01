const MAX_RETRIES = 5;

export function shouldRetry(operation) {
  return operation.retryCount < MAX_RETRIES;
}

export function getRetryDelay(retryCount) {
  const delays = [
    5000,

    30000,

    120000,

    600000,

    1800000,
  ];

  return delays[retryCount] ?? null;
}

// ---------------------------------------------------------------------------
// Stuck-PROCESSING recovery (Speed Pass)
//
// An operation only sits in PROCESSING while processSyncQueue is actively
// working on it. If the tab is closed, crashes or loses power mid-flight,
// the row would stay PROCESSING forever: getPending() never picks it up
// again and the sale is silently lost. Any PROCESSING row whose last
// update is older than this threshold is therefore treated as abandoned
// and recovered (retried, or failed loudly when out of retries).
// ---------------------------------------------------------------------------
export const STUCK_PROCESSING_THRESHOLD_MS = 60_000;

export function isStuckProcessing(operation, now = Date.now()) {
  if (!operation || operation.status !== "PROCESSING") {
    return false;
  }

  const updatedAt = operation.updatedAt
    ? new Date(operation.updatedAt).getTime()
    : 0;

  return now - updatedAt > STUCK_PROCESSING_THRESHOLD_MS;
}

// Decide what recovery should do with a stuck operation: "RETRY" while it
// still has retries left, otherwise "FAIL" — never drop it silently.
export function stuckRecoveryAction(operation) {
  return shouldRetry(operation) ? "RETRY" : "FAIL";
}
