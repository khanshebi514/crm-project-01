export async function sendSyncOperation(operation) {
  const response = await fetch("/api/sync", {
    method: "POST",

    headers: {
      "Content-Type": "application/json",
    },

    body: JSON.stringify({
      operationId: operation.id,

      tenantId: operation.tenantId,

      userId: operation.userId,

      entity: operation.entity,

      operation: operation.operation,

      payload:
        typeof operation.payload === "string"
          ? JSON.parse(operation.payload)
          : operation.payload,
    }),
  });

  const data = await response.json();

  if (!response.ok || !data.success) {
    throw new Error(data.message || "Sync API failed");
  }

  // Defence in depth: only a SYNCED status means the server really has
  // the operation. Anything else must throw so the queue keeps the item
  // and retries instead of dropping it as done.
  if (data.status && data.status !== "SYNCED") {
    throw new Error(
      data.message || `Sync did not complete (status: ${data.status})`,
    );
  }

  return data;
}
