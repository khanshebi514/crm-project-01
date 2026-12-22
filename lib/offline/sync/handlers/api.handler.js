import { sendSyncOperation } from "../api-sync-client";

export async function apiSyncHandler(operation) {

  const result = await sendSyncOperation(operation);

  return result;
}
