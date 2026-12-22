"use client";

import { useEffect, useState } from "react";

import { resetClientSession } from "@/lib/offline/cache/client-session";

// Multi-shop switcher (LOW #42 fix, 16 Dec 2026). Hidden for
// single-shop users. Switching does a hard navigation so every
// screen, the cache bootstrap and page state reload for the new
// shop; the offline sync queue is NOT wiped (queued sales carry
// their own tenantId and must still sync).
export default function TenantSwitcher() {
  const [tenants, setTenants] = useState([]);
  const [activeTenantId, setActiveTenantId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    fetch("/api/auth/session")
      .then((r) => r.json())
      .then((data) => {
        if (cancelled || !data?.authenticated) return;
        setTenants(data.tenants || []);
        setActiveTenantId(data.activeTenantId || "");
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  if (tenants.length < 2) return null;

  async function switchTenant(tenantId) {
    if (!tenantId || tenantId === activeTenantId) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/auth/switch-tenant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tenantId }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.success) {
        throw new Error(data.message || "Could not switch shop");
      }
      resetClientSession();
      // Hard navigation on purpose: cache bootstrap + page state
      // must reload for the new shop.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/dashboard");
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <div className="flex items-center gap-2">
      <label className="sr-only" htmlFor="tenant-switcher">
        Switch shop
      </label>
      <select
        id="tenant-switcher"
        value={activeTenantId}
        disabled={busy}
        onChange={(e) => switchTenant(e.target.value)}
        className="max-w-40 rounded-md border border-border bg-surface px-2 py-1.5 text-sm text-text-primary disabled:opacity-60"
      >
        {tenants.map((tenant) => (
          <option key={tenant.id} value={tenant.id}>
            {tenant.name}
          </option>
        ))}
      </select>
      {error && <span className="text-xs text-red-600">{error}</span>}
    </div>
  );
}
