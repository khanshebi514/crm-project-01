"use client";

import { useState } from "react";

import { useRouter } from "next/navigation";

// Small activate / deactivate (suspend) button used in the admin lists.
// `endpoint` is the item's API path; PATCHes { isActive: next }.
export default function ToggleActiveButton({ endpoint, isActive, labels }) {
  const router = useRouter();

  const [busy, setBusy] = useState(false);

  const [error, setError] = useState("");

  async function toggle() {
    setBusy(true);

    setError("");

    try {
      const response = await fetch(endpoint, {
        method: "PATCH",

        headers: {
          "Content-Type": "application/json",
        },

        body: JSON.stringify({
          isActive: !isActive,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Update failed");
      }

      router.refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="inline-flex flex-col items-end gap-1">
      <button
        onClick={toggle}
        disabled={busy}
        className={`rounded-md px-3 py-1.5 text-xs font-medium disabled:opacity-60 ${
          isActive
            ? "border border-red-200 text-red-600"
            : "bg-primary text-primary-foreground"
        }`}
      >
        {busy ? "..." : isActive ? labels.off : labels.on}
      </button>

      {error && <span className="text-xs text-red-600">{error}</span>}
    </span>
  );
}
