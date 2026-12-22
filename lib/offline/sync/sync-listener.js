import { startSync } from "./sync-engine";

// On reconnect: run the queue, then let the caller refresh its caches
// so anything that just synced shows up in the lists right away.
export function registerSyncListener(onSynced) {
  if (typeof window === "undefined") {
    return;
  }

  window.addEventListener("online", async () => {

    const result = await startSync();

    if (result?.success && onSynced) {
      await onSynced(result);
    }
  });
}
