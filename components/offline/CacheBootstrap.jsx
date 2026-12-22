"use client";

// Speed Pass bootstrap, mounted once in the dashboard layout:
//   - warms the client session,
//   - seeds every cache table in the background after login,
//   - registers the reconnect listener so queued operations sync as
//     soon as the connection returns (and caches refresh right after,
//     so a just-synced offline sale shows up in the lists).

import { useEffect } from "react";

import { getClientSession } from "@/lib/offline/cache/client-session";

import { seedAllCaches } from "@/lib/offline/cache/cache-store";

import { registerSyncListener } from "@/lib/offline/sync/sync-listener";

import { startSync } from "@/lib/offline/sync/sync-engine";

export default function CacheBootstrap() {
  useEffect(() => {
    let cancelled = false;

    (async () => {
      const session = await getClientSession();

      if (cancelled || !session?.tenantId) {
        return;
      }

      registerSyncListener(async () => {
        await seedAllCaches(session.tenantId);
      });

      await seedAllCaches(session.tenantId);

      // Anything queued from a previous offline session gets a chance
      // to sync right away, not only on the next online event.
      if (typeof navigator !== "undefined" && navigator.onLine) {
        const result = await startSync();

        if (result?.processed > 0) {
          await seedAllCaches(session.tenantId);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  return null;
}
