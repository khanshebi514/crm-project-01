export const databaseVersion = 2;

// Version 1 tables — the original offline engine (sync queue + the
// signed-in user snapshot). Kept exactly as shipped so existing
// browsers upgrade in place.
export const tablesV1 = {
  metadata: `
  &key,
  value
`,

  syncQueue: `
     id,
    entity,
    operation,
    status,
    retryCount,
    createdAt,
    updatedAt
  `,

  offlineUsers: `
    id,
  userId,
  tenantId,
  permissions
  `,
};

// Version 2 tables — the Speed Pass read cache. The server stays the
// single source of truth for stock / khata / money; these tables only
// hold the last server response per tenant so list screens can paint
// instantly and refresh in the background. Every row carries the
// tenantId it belongs to and is wiped on logout.
export const tables = {
  ...tablesV1,

  cachedProducts: `
    id,
    tenantId,
    name,
    updatedAt
  `,

  cachedCustomers: `
    id,
    tenantId,
    name,
    updatedAt
  `,

  cachedUnits: `
    id,
    tenantId,
    updatedAt
  `,

  cachedCategories: `
    id,
    tenantId,
    updatedAt
  `,

  cachedSales: `
    id,
    tenantId,
    createdAt
  `,
};
