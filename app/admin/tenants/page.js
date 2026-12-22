import { listAdminTenants } from "@/lib/admin/admin-service";

import ToggleActiveButton from "@/components/admin/ToggleActiveButton";

export default async function AdminTenantsPage() {
  const tenants = await listAdminTenants();

  return (
    <div>
      <section className="sai-page-header">
        <h2 className="sai-page-title">Tenants (Shops)</h2>

        <p className="sai-page-description">
          Every business account, its owner, size, and current subscription.
          Suspending a shop blocks its access until you activate it again.
        </p>
      </section>

      <section className="sai-card overflow-x-auto p-0">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border bg-surface-secondary text-left">
              <th className="px-4 py-3">Shop</th>
              <th className="px-4 py-3">Owner</th>
              <th className="px-4 py-3">Size</th>
              <th className="px-4 py-3">Subscription</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>

          <tbody>
            {tenants.map((tenant) => (
              <tr key={tenant.id} className="border-b border-border last:border-0">
                <td className="px-4 py-3">
                  <p className="font-medium">{tenant.name}</p>

                  <p className="text-text-secondary">
                    Joined {new Date(tenant.createdAt).toLocaleDateString()}
                  </p>
                </td>

                <td className="px-4 py-3">
                  <p>{tenant.ownerName}</p>

                  <p className="text-text-secondary">{tenant.ownerEmail}</p>
                </td>

                <td className="px-4 py-3 text-text-secondary">
                  {tenant.members} users · {tenant.customers} customers ·{" "}
                  {tenant.products} products · {tenant.sales} sales
                </td>

                <td className="px-4 py-3 text-text-secondary">
                  {tenant.subscription ? (
                    <>
                      {tenant.subscription.planName} ·{" "}
                      {tenant.subscription.status}
                      {tenant.subscription.currentPeriodEnd && (
                        <>
                          <br />
                          until{" "}
                          {new Date(
                            tenant.subscription.currentPeriodEnd,
                          ).toLocaleDateString()}
                        </>
                      )}
                    </>
                  ) : (
                    "No subscription"
                  )}
                </td>

                <td className="px-4 py-3">
                  {tenant.isActive ? "Active" : "Suspended"}
                </td>

                <td className="px-4 py-3 text-right">
                  <ToggleActiveButton
                    endpoint={`/api/admin/tenants/${tenant.id}`}
                    isActive={tenant.isActive}
                    labels={{ on: "Activate", off: "Suspend" }}
                  />
                </td>
              </tr>
            ))}

            {!tenants.length && (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-text-secondary">
                  No shops yet.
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
