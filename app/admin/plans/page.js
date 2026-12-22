import { listAdminPlans } from "@/lib/admin/admin-service";

export default async function AdminPlansPage() {
  const plans = await listAdminPlans();

  return (
    <div>
      <section className="sai-page-header">
        <h2 className="sai-page-title">Plans</h2>

        <p className="sai-page-description">
          The subscription plans shops can buy. Prices shown here come from
          the database — the public pricing page uses lib/pricing/pricing-
          config.js, so keep the two in step when prices change.
        </p>
      </section>

      <section className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        {plans.map((plan) => (
          <div key={plan.id} className="sai-card">
            <div className="flex items-start justify-between">
              <h3 className="text-lg font-semibold">{plan.name}</h3>

              {plan.isDefault && (
                <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
                  DEFAULT
                </span>
              )}
            </div>

            <p className="mt-2 text-2xl font-bold">
              Rs {plan.price.toLocaleString()}
              <span className="text-sm font-normal text-text-secondary">
                /{plan.billingInterval === "YEARLY" ? "year" : "month"}
              </span>
            </p>

            <p className="mt-2 text-sm text-text-secondary">
              Code {plan.code} · Trial {plan.trialDays} days ·{" "}
              {plan.subscribers} subscriptions ·{" "}
              {plan.isActive ? "Active" : "Inactive"}
            </p>
          </div>
        ))}

        {!plans.length && (
          <p className="text-sm text-text-secondary">
            No plans in the database yet — plans are created automatically
            when a shop starts checkout from the pricing configuration.
          </p>
        )}
      </section>
    </div>
  );
}

export const dynamic = "force-dynamic";
