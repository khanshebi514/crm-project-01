"use client";

import { useEffect } from "react";

import Link from "next/link";

// Friendly full-area error screen used by the app's error boundaries —
// replaces Next.js' raw crash page. If the failure is a lapsed
// subscription, the message says so and points at renewal.
export default function ErrorScreen({ error, retry, showBillingLink = false }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  const message = error?.message || "";

  const looksLikeSubscription =
    /subscription/i.test(message) || error?.code === "SUBSCRIPTION_EXPIRED";

  return (
    <div className="flex min-h-[50vh] items-center justify-center p-6">
      <div className="sai-card w-full max-w-md text-center">
        <p className="text-4xl">⚠️</p>

        <h2 className="mt-3 text-lg font-semibold text-text-primary">
          {looksLikeSubscription
            ? "Your subscription has ended"
            : "Something went wrong"}
        </h2>

        <p className="mt-2 text-sm text-text-secondary">
          {looksLikeSubscription
            ? "Your plan or trial is over, so this part of the shop is paused. Renew your plan and everything picks up right where it left off."
            : "This screen hit a problem. Your data is safe — try again, and if it keeps happening, note what you were doing and contact support."}
        </p>

        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => retry()}
            className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
          >
            Try Again
          </button>

          {(looksLikeSubscription || showBillingLink) && (
            <Link
              href="/dashboard/billing"
              className="rounded-md border border-border px-4 py-2 text-sm font-medium"
            >
              Billing & Plans
            </Link>
          )}

          <Link
            href="/dashboard"
            className="rounded-md border border-border px-4 py-2 text-sm font-medium"
          >
            Go to Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
