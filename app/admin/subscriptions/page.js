import {
  listAdminPlans,
  listAdminSubscriptions,
} from "@/lib/admin/admin-service";

import SubscriptionActions from "@/components/admin/SubscriptionActions";

export default async function AdminSubscriptionsPage() {
  const [subscriptions, plans] = await Promise.all([
    listAdminSubscriptions(),

    listAdminPlans(),
  ]);

  return (
    <div>
      <section className="sai-page-header">
        <h2 className="sai-page-title">Subscriptions</h2>

        <p className="sai-page-description">
          Change the plan of a shop, set its status, or extend its period — for
          manual payments, trials, or goodwill. Every change is written to
          the audit log.
        </p>
      </section>

      <section className="sai-card overflow-x-auto p-0">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border bg-surface-secondary text-left">
              <th className="px-4 py-3">Shop</th>
              <th className="px-4 py-3">Plan</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Period Ends</th>
              <th className="px-4 py-3">Manage</th>
            </tr>
          </thead>

          <tbody>
            {subscriptions.map((sub) => (
              <tr key={sub.id} className="border-b border-border last:border-0">
                <td className="px-4 py-3 font-medium">{sub.tenantName}</td>

                <td className="px-4 py-3 text-text-secondary">
                  {sub.planName} (Rs {sub.planPrice.toLocaleString()}/
                  {sub.billingInterval === "YEARLY" ? "yr" : "mo"})
                </td>

                <td className="px-4 py-3">{sub.status}</td>

                <td className="px-4 py-3 text-text-secondary">
                  {sub.currentPeriodEnd
                    ? new Date(sub.currentPeriodEnd).toLocaleDateString()
                    : sub.trialEndsAt
                      ? `Trial until ${new Date(sub.trialEndsAt).toLocaleDateString()}`
                      : "—"}
                </td>

                <td className="px-4 py-3">
                  <SubscriptionActions subscription={sub} plans={plans} />
                </td>
              </tr>
            ))}

            {!subscriptions.length && (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-text-secondary">
                  No subscriptions yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>
    </div>
  );
}

export const dynamic = "force-dynamic";
