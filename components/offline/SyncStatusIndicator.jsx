"use client";

// Sync-status indicator for the dashboard header (Speed Pass).
// Driven by the offline sync queue:
//   ⚠ N failed   — server rejected something; needs the user's eye
//   ⏳ N pending — queued, will sync when the connection allows
//   ✓ Synced     — queue is clear
// Clicking it kicks a sync attempt (and re-reads the counts).

import { useCallback, useEffect, useState } from "react";

import { syncQueueRepository } from "@/lib/offline/repositories/syncQueue.repository";

import { startSync } from "@/lib/offline/sync/sync-engine";

export default function SyncStatusIndicator() {
  const [counts, setCounts] = useState(null);

  const [firstFailure, setFirstFailure] = useState(null);

  const [syncing, setSyncing] = useState(false);

  const load = useCallback(async () => {
    try {
      const next = await syncQueueRepository.getCounts();

      setCounts(next);

      if (next.failed > 0) {
        const failed = await syncQueueRepository.getFailed();

        setFirstFailure(failed[0] ?? null);
      } else {
        setFirstFailure(null);
      }
    } catch (error) {
      // IndexedDB unavailable (private mode etc.) — stay invisible
      // rather than breaking the header.
      console.error("Sync status read failed", error);

      setCounts(null);
    }
  }, []);

  useEffect(() => {
    // Deferred into a timer callback: the counts arrive from
    // IndexedDB asynchronously and update state when they land.
    const initial = setTimeout(load, 0);

    const timer = setInterval(load, 15000);

    const onOnline = () => load();

    window.addEventListener("online", onOnline);

    return () => {
      clearTimeout(initial);

      clearInterval(timer);

      window.removeEventListener("online", onOnline);
    };
  }, [load]);

  async function handleClick() {
    setSyncing(true);

    try {
      await startSync();
    } finally {
      setSyncing(false);

      load();
    }
  }

  if (!counts) {
    return null;
  }

  const waiting = counts.pending + counts.processing;

  let label = "✓ Synced";

  let classes = "border-success/30 bg-success-background text-success";

  let title = "Everything is synced with the server.";

  if (counts.failed > 0) {
    label = `⚠ ${counts.failed} failed`;

    classes = "border-danger/30 bg-danger-background text-danger";

    title =
      firstFailure?.lastError ||
      "A queued operation was rejected by the server. Tap to retry sync.";
  } else if (waiting > 0) {
    label = syncing ? "⏳ Syncing…" : `⏳ ${waiting} pending`;

    classes = "border-warning/30 bg-warning-background text-warning";

    title = "Operations are queued and will sync when the connection allows.";
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      title={title}
      className={`
        inline-flex
        items-center
        gap-1.5
        rounded-full
        border
        px-3
        py-1.5
        text-xs
        font-medium
        transition
        ${classes}
      `}
    >
      {label}
    </button>
  );
}
