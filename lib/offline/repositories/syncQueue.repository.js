import { offlineDB } from "../db";

export const syncQueueRepository = {
  async add(operation) {
    return await offlineDB.syncQueue.add({
      ...operation,

      status: operation.status ?? "PENDING",

      retryCount: operation.retryCount ?? 0,

      createdAt: new Date(),

      updatedAt: new Date(),
    });
  },

  async getPending() {
    return await offlineDB.syncQueue
      .where("status")
      .equals("PENDING")
      .toArray();
  },

  async getProcessing() {
    return await offlineDB.syncQueue
      .where("status")
      .equals("PROCESSING")
      .toArray();
  },

  async getFailed() {
    // "FAILED" is the current terminal status; "FAILED_PERMANENT" was
    // written by older builds — count both so nothing hides.
    return await offlineDB.syncQueue
      .where("status")
      .anyOf("FAILED", "FAILED_PERMANENT")
      .toArray();
  },

  // Counts for the sync-status indicator: one pass over the queue,
  // grouped by status. FAILED_PERMANENT folds into failed.
  async getCounts() {
    const counts = {
      pending: 0,

      processing: 0,

      failed: 0,

      synced: 0,
    };

    await offlineDB.syncQueue.each((operation) => {
      if (operation.status === "PENDING") {
        counts.pending++;
      } else if (operation.status === "PROCESSING") {
        counts.processing++;
      } else if (
        operation.status === "FAILED" ||
        operation.status === "FAILED_PERMANENT"
      ) {
        counts.failed++;
      } else if (operation.status === "SYNCED") {
        counts.synced++;
      }
    });

    return counts;
  },

  async updateStatus(id, status, lastError) {
    const changes = {
      status,

      updatedAt: new Date(),
    };

    // Preserve the reason on the row so a failed operation can tell the
    // user WHY (server wins — its message is the explanation).
    if (lastError !== undefined) {
      changes.lastError = lastError;
    }

    return await offlineDB.syncQueue.update(id, changes);
  },

  async incrementRetry(id) {
    const item = await offlineDB.syncQueue.get(id);

    if (!item) {
      return;
    }

    return await offlineDB.syncQueue.update(
      id,

      {
        retryCount: item.retryCount + 1,

        updatedAt: new Date(),
      },
    );
  },

  async getById(id) {
    return await offlineDB.syncQueue.get(id);
  },

  async clearAll() {
    return await offlineDB.syncQueue.clear();
  },

  async remove(id) {
    return await offlineDB.syncQueue.delete(id);
  },
};
