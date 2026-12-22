// ---------------------------------------------------------------------------
// Speed Pass — client read cache on top of the offline Dexie database.
//
// The server stays the single source of truth for stock / khata / money.
// This cache only holds the last server response per tenant so the list
// screens can paint instantly and refresh in the background. Every row is
// stamped with the tenantId it belongs to, reads are always tenant
// scoped, and the whole database is deleted on logout so a shared
// computer never leaks one shop's data to the next.
// ---------------------------------------------------------------------------

import { offlineDB } from "../db";

import { getClientSession } from "./client-session";

export const CACHE_TABLES = {
  products: "cachedProducts",

  customers: "cachedCustomers",

  units: "cachedUnits",

  categories: "cachedCategories",

  sales: "cachedSales",
};

const CACHE_CHANGED_EVENT = "sai:cache-changed";

export function notifyCacheChanged(entity) {
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent(CACHE_CHANGED_EVENT, { detail: { entity } }),
    );
  }
}

export function onCacheChanged(handler) {
  if (typeof window === "undefined") {
    return () => {};
  }

  const listener = (event) => handler(event.detail?.entity);

  window.addEventListener(CACHE_CHANGED_EVENT, listener);

  return () => window.removeEventListener(CACHE_CHANGED_EVENT, listener);
}

function tableFor(entity) {
  const table = CACHE_TABLES[entity];

  if (!table) {
    throw new Error(`Unknown cache entity: ${entity}`);
  }

  return offlineDB[table];
}

function stamp(entity, tenantId, row) {
  return {
    ...row,

    tenantId,

    _cachedAt: Date.now(),
  };
}

// Replace one tenant's cached rows for an entity with a fresh server
// page. Done in a transaction so a screen never reads a half-written
// cache.
export async function replaceCache(entity, tenantId, rows) {
  const table = tableFor(entity);

  const stamped = rows.map((row) => stamp(entity, tenantId, row));

  await offlineDB.transaction("rw", table, async () => {
    await table.where("tenantId").equals(tenantId).delete();

    if (stamped.length) {
      await table.bulkPut(stamped);
    }
  });

  await offlineDB.metadata.put({
    key: `cacheUpdatedAt:${entity}:${tenantId}`,

    value: Date.now(),
  });

  notifyCacheChanged(entity);
}

export async function readCache(entity, tenantId) {
  if (!tenantId) {
    return [];
  }

  const table = tableFor(entity);

  const rows = await table.where("tenantId").equals(tenantId).toArray();

  // Sales read newest-first, matching the server list order.
  if (entity === "sales") {
    rows.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }

  return rows;
}

export async function upsertCache(entity, tenantId, row) {
  if (!tenantId || !row?.id) {
    return;
  }

  await tableFor(entity).put(stamp(entity, tenantId, row));

  notifyCacheChanged(entity);
}

export async function removeFromCache(entity, tenantId, id) {
  if (!tenantId || !id) {
    return;
  }

  await tableFor(entity).delete(id);

  notifyCacheChanged(entity);
}

export async function getCacheUpdatedAt(entity, tenantId) {
  const row = await offlineDB.metadata.get(
    `cacheUpdatedAt:${entity}:${tenantId}`,
  );

  return row?.value ?? null;
}

// Wipe EVERYTHING local (cache + queue + user snapshot). Used on
// logout: the next shop signing in on this browser starts clean.
export async function clearAllLocalData() {
  try {
    await offlineDB.delete();

    // Leave the (now empty) database openable for the next login.
    await offlineDB.open();
  } catch (error) {
    // Database may be blocked by another tab; fall back to clearing
    // every table so no tenant data survives the logout.
    console.error("offlineDB.delete failed, clearing tables", error);

    for (const table of offlineDB.tables) {
      await table.clear();
    }
  }
}

// ---------------------------------------------------------------------------
// Background seeding / refresh from the existing API routes.
// ---------------------------------------------------------------------------

async function fetchJson(url) {
  const response = await fetch(url);

  const data = await response.json();

  if (!response.ok || !data.success) {
    throw new Error(data.message || `Request failed: ${url}`);
  }

  return data;
}

// Products come from the paginated products API; page through until
// the whole catalogue is cached (bounded so a huge catalogue cannot
// loop forever — 25 pages x 200 = 5,000 products).
export async function refreshProductsCache(tenantId) {
  const limit = 200;

  let page = 1;

  let collected = [];

  let total = Infinity;

  while (collected.length < total && page <= 25) {
    const data = await fetchJson(
      `/api/products?limit=${limit}&page=${page}`,
    );

    collected = collected.concat(data.products || []);

    total = data.total ?? collected.length;

    page++;
  }

  await replaceCache("products", tenantId, collected);

  return collected;
}

export async function refreshCustomersCache(tenantId) {
  const data = await fetchJson("/api/customers");

  const customers = data.customers || [];

  await replaceCache("customers", tenantId, customers);

  return customers;
}

export async function refreshUnitsCache(tenantId) {
  const data = await fetchJson("/api/units");

  const units = data.units || [];

  await replaceCache("units", tenantId, units);

  return units;
}

export async function refreshCategoriesCache(tenantId) {
  const data = await fetchJson("/api/categories");

  const categories = data.categories || [];

  await replaceCache("categories", tenantId, categories);

  return categories;
}

// Recent sales only (the sales list shows the newest 50) — the full
// history always comes from the server.
export async function refreshSalesCache(tenantId) {
  const data = await fetchJson("/api/sales?limit=50");

  const sales = data.sales || [];

  await replaceCache("sales", tenantId, sales);

  return sales;
}

const REFRESHERS = {
  products: refreshProductsCache,

  customers: refreshCustomersCache,

  units: refreshUnitsCache,

  categories: refreshCategoriesCache,

  sales: refreshSalesCache,
};

export async function refreshCache(entity, tenantId) {
  const refresher = REFRESHERS[entity];

  if (!refresher) {
    throw new Error(`Unknown cache entity: ${entity}`);
  }

  return await refresher(tenantId);
}

// Refresh one entity for whoever is signed in — used by mutation
// components (product create/edit/delete, sale create) that know WHAT
// changed but should not have to handle session lookup themselves.
// Fire-and-forget safe: failures are swallowed, the next screen mount
// refreshes anyway.
export async function refreshCacheForSession(entity) {
  try {
    const session = await getClientSession();

    if (session?.tenantId) {
      await refreshCache(entity, session.tenantId);
    }
  } catch (error) {
    console.error("Cache refresh failed", entity, error);
  }
}

// Seed every cache table in the background after login. Individual
// failures are swallowed per entity (a screen can still fall back to
// its own fetch) — seeding must never break the dashboard.
export async function seedAllCaches(tenantId) {
  if (!tenantId) {
    return;
  }

  await Promise.allSettled(
    Object.keys(REFRESHERS).map((entity) => refreshCache(entity, tenantId)),
  );
}
