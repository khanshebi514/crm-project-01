"use client";

import { useState } from "react";

import { useRouter } from "next/navigation";

const STATUSES = ["TRIALING", "ACTIVE", "PAST_DUE", "CANCELED", "EXPIRED", "SUSPENDED"];

// Per-row subscription controls for the admin: change plan, change
// status, or extend the current period by N days (manual payments,
// trials and goodwill extensions all go through here).
export default function SubscriptionActions({ subscription, plans }) {
  const router = useRouter();

  const [planId, setPlanId] = useState(subscription.planId);

  const [status, setStatus] = useState(subscription.status);

  const [days, setDays] = useState("");

  const [busy, setBusy] = useState(false);

  const [message, setMessage] = useState("");

  async function apply() {
    setBusy(true);

    setMessage("");

    try {
      const body = {};

      if (planId !== subscription.planId) {
        body.planId = planId;
      }

      if (status !== subscription.status) {
        body.status = status;
      }

      if (days) {
        body.extendDays = Number(days);
      }

      if (!Object.keys(body).length) {
        setMessage("No changes selected");

        return;
      }

      const response = await fetch(
        `/api/admin/subscriptions/${subscription.id}`,
        {
          method: "PATCH",

          headers: {
            "Content-Type": "application/json",
          },

          body: JSON.stringify(body),
        },
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Update failed");
      }

      setDays("");

      setMessage("Saved");

      router.refresh();
    } catch (err) {
      setMessage(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <select
        value={planId}
        onChange={(e) => setPlanId(e.target.value)}
        className="sai-input w-auto px-2 py-1.5 text-xs"
      >
        {plans.map((plan) => (
          <option key={plan.id} value={plan.id}>
            {plan.name} — Rs {plan.price.toLocaleString()}/
            {plan.billingInterval === "YEARLY" ? "yr" : "mo"}
          </option>
        ))}
      </select>

      <select
        value={status}
        onChange={(e) => setStatus(e.target.value)}
        className="sai-input w-auto px-2 py-1.5 text-xs"
      >
        {STATUSES.map((s) => (
          <option key={s} value={s}>
            {s}
          </option>
        ))}
      </select>

      <input
        type="number"
        min="1"
        value={days}
        onChange={(e) => setDays(e.target.value)}
        placeholder="+ days"
        className="sai-input w-20 px-2 py-1.5 text-xs"
      />

      <button
        onClick={apply}
        disabled={busy}
        className="rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground disabled:opacity-60"
      >
        {busy ? "..." : "Apply"}
      </button>

      {message && <span className="text-xs text-text-secondary">{message}</span>}
    </div>
  );
}
