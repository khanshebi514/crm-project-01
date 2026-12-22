"use client";

// Speed Pass — cache-first list hook.
//
// Paint order on every mount:
//   1. whatever the caller already has (initialItems),
//   2. the local Dexie cache for this tenant (instant, works offline),
//   3. a background refresh from the API, which also rewrites the
//      cache and updates the screen when it lands.
// The hook also re-reads the cache whenever another part of the app
// announces a change for the same entity (a create/edit/delete or a
// completed sync), so lists never sit on stale rows after a mutation.

import { useCallback, useEffect, useState } from "react";

import {
  readCache,
  refreshCache,
  onCacheChanged,
} from "@/lib/offline/cache/cache-store";

import { getClientSession } from "@/lib/offline/cache/client-session";

export function useCacheFirstList(entity, initialItems = []) {
  const [items, setItems] = useState(initialItems);

  const [loading, setLoading] = useState(initialItems.length === 0);

  const [refreshing, setRefreshing] = useState(false);

  const loadFromCache = useCallback(async () => {
    const session = await getClientSession();

    if (!session?.tenantId) {
      return false;
    }

    const rows = await readCache(entity, session.tenantId);

    if (rows.length) {
      setItems(rows);

      setLoading(false);

      return true;
    }

    return false;
  }, [entity]);

  const refresh = useCallback(async () => {
    const session = await getClientSession();

    if (!session?.tenantId) {
      setLoading(false);

      return;
    }

    setRefreshing(true);

    try {
      const rows = await refreshCache(entity, session.tenantId);

      setItems(rows);
    } catch (error) {
      // Offline or server error: keep showing cache / initial items.
      console.error(`Cache-first refresh failed for ${entity}`, error);
    } finally {
      setRefreshing(false);

      setLoading(false);
    }
  }, [entity]);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      await loadFromCache();

      if (!cancelled) {
        await refresh();
      }
    })();

    const unsubscribe = onCacheChanged((changedEntity) => {
      if (changedEntity === entity) {
        loadFromCache();
      }
    });

    return () => {
      cancelled = true;

      unsubscribe();
    };
  }, [entity, loadFromCache, refresh]);

  return {
    items,

    setItems,

    loading,

    refreshing,

    refresh,
  };
}
