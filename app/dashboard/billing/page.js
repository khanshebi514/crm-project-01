"use client";

import { Suspense, useEffect, useState } from "react";

import { useSearchParams } from "next/navigation";

function BillingContent() {
  const searchParams = useSearchParams();

  const paymentResult = searchParams.get("payment");

  const [data, setData] = useState(null);

  const [loading, setLoading] = useState(true);

  const [yearly, setYearly] = useState(false);

  const [paying, setPaying] = useState("");

  const [error, setError] = useState("");

  useEffect(() => {
    async function load() {
      try {
        const response = await fetch("/api/billing");

        const json = await response.json();

        if (json.success) {
          setData(json);
        } else {
          // A failed load is NOT the same as "no subscription" —
          // say so instead of showing a misleading empty state.
          setError(json.message || "Billing could not be loaded.");
        }
      } catch {
        setError("Billing could not be loaded. Check your connection and refresh.");
      } finally {
        setLoading(false);
      }
    }

    load();
  }, []);

  async function pay(planKey, provider) {
    setError("");

    setPaying(`${planKey}:${provider}`);

    try {
      const response = await fetch("/api/billing", {
        method: "POST",

        headers: {
          "Content-Type": "application/json",
        },

        body: JSON.stringify({
          planKey,

          interval: yearly ? "YEARLY" : "MONTHLY",

          provider,
        }),
      });

      const json = await response.json();

      if (!response.ok || !json.success) {
        throw new Error(json.message || "Could not start payment");
      }

      const { postUrl, fields } = json.checkout;

      const form = document.createElement("form");

      form.method = "POST";

      form.action = postUrl;

      for (const [name, value] of Object.entries(fields)) {
        const input = document.createElement("input");

        input.type = "hidden";

        input.name = name;

        input.value = String(value);

        form.appendChild(input);
      }

      document.body.appendChild(form);

      form.submit();
    } catch (err) {
      setError(err.message);

      setPaying("");
    }
  }

  if (loading) {
    return <p className="text-sm text-text-secondary">Loading billing...</p>;
  }

  if (error && !data) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
        {error}
      </div>
    );
  }

  const subscription = data?.subscription;

  const providers = data?.providers ?? {};

  const anyProvider = providers.jazzcash || providers.easypaisa;

  return (
    <div className="space-y-6">
      <section className="sai-page-header">
        <h1 className="text-2xl font-bold">Billing</h1>

        <p className="sai-page-description">
          Your SAI subscription — pay easily with JazzCash or Easypaisa.
        </p>
      </section>

      {paymentResult === "success" && (
        <div className="rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-800">
          Payment successful — your subscription is now active. Shukriya!
        </div>
      )}

      {paymentResult === "failed" && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          The payment did not complete. No amount was charged to your
          subscription — you can try again.
        </div>
      )}

      <section className="sai-card p-5">
        <h3 className="sai-section-title">Current Subscription</h3>

        {subscription ? (
          <div className="mt-3 space-y-1 text-sm">
            <p>
              Plan: <strong>{subscription.planName || "—"}</strong>
            </p>

            <p>
              Status: <strong>{subscription.status}</strong>
            </p>

            {subscription.currentPeriodEnd && (
              <p>
                Current period ends:{" "}
                <strong>
                  {new Date(subscription.currentPeriodEnd).toLocaleDateString()}
                </strong>
              </p>
            )}

            {subscription.trialEndsAt && subscription.status === "TRIALING" && (
              <p>
                Trial ends:{" "}
                <strong>
                  {new Date(subscription.trialEndsAt).toLocaleDateString()}
                </strong>
              </p>
            )}
          </div>
        ) : (
          <p className="mt-3 text-sm text-text-secondary">
            No subscription yet — choose a plan below to activate.
          </p>
        )}
      </section>

      <div className="inline-flex rounded-lg border border-border p-1">
        <button
          onClick={() => setYearly(false)}
          className={`rounded-md px-4 py-2 text-sm ${!yearly ? "bg-primary text-primary-foreground" : ""}`}
        >
          Monthly
        </button>

        <button
          onClick={() => setYearly(true)}
          className={`rounded-md px-4 py-2 text-sm ${yearly ? "bg-primary text-primary-foreground" : ""}`}
        >
          Yearly (2 months free)
        </button>
      </div>

      {!anyProvider && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          Online payment is being set up. The JazzCash / Easypaisa merchant
          accounts are not connected yet, so the pay buttons are disabled for
          now.
        </div>
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="grid gap-6 md:grid-cols-2">
        {(data?.plans ?? []).map((plan) => (
          <div key={plan.key} className="sai-card p-6">
            <h3 className="text-xl font-semibold">{plan.name}</h3>

            <p className="mt-2 text-sm text-text-secondary">
              {plan.description}
            </p>

            <p className="mt-4 text-3xl font-bold">
              ₨ {(yearly ? plan.yearly : plan.monthly).toLocaleString()}
              <span className="text-sm font-normal text-text-secondary">
                /{yearly ? "year" : "month"}
              </span>
            </p>

            <ul className="mt-4 space-y-2 text-sm">
              {plan.features.map((feature) => (
                <li key={feature}>✓ {feature}</li>
              ))}
            </ul>

            <div className="mt-6 space-y-2">
              <button
                onClick={() => pay(plan.key, "jazzcash")}
                disabled={!providers.jazzcash || paying !== ""}
                className="block w-full rounded-lg bg-primary px-4 py-3 text-center font-medium text-primary-foreground disabled:opacity-50"
              >
                {paying === `${plan.key}:jazzcash`
                  ? "Opening JazzCash..."
                  : "Pay with JazzCash"}
              </button>

              <button
                onClick={() => pay(plan.key, "easypaisa")}
                disabled={!providers.easypaisa || paying !== ""}
                className="block w-full rounded-lg border border-border px-4 py-3 text-center font-medium disabled:opacity-50"
              >
                {paying === `${plan.key}:easypaisa`
                  ? "Opening Easypaisa..."
                  : "Pay with Easypaisa"}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function BillingPage() {
  return (
    <Suspense fallback={<p className="text-sm">Loading billing...</p>}>
      <BillingContent />
    </Suspense>
  );
}
