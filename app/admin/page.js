import Link from "next/link";

import { getPlatformOverview } from "@/lib/admin/admin-service";

export default async function AdminPage() {
  const overview = await getPlatformOverview();

  return (
    <div>
      <section className="sai-page-header">
        <h2 className="sai-page-title">Platform Overview</h2>

        <p className="sai-page-description">
          Monitor users, tenants, subscriptions, and platform activity.
        </p>
      </section>

      <section className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
        <AdminStatCard
          title="Users"
          value={overview.users}
          description="Registered platform users"
        />

        <AdminStatCard
          title="Tenants (Shops)"
          value={overview.tenants}
          description="Business accounts"
        />

        <AdminStatCard
          title="Active Subscriptions"
          value={overview.activeSubscriptions}
          description={`${overview.trialingSubscriptions} on trial`}
        />

        <AdminStatCard
          title="Monthly Revenue"
          value={`Rs ${overview.monthlyRevenue.toLocaleString()}`}
          description="From active subscriptions"
        />
      </section>

      <section className="mt-8 grid gap-6 lg:grid-cols-2">
        <div className="sai-card">
          <div className="flex items-center justify-between">
            <h3 className="sai-section-title">Newest Shops</h3>

            <Link
              href="/admin/tenants"
              className="text-sm font-medium text-primary"
            >
              View all
            </Link>
          </div>

          <div className="mt-4 space-y-3">
            {overview.recentTenants.map((tenant) => (
              <div
                key={tenant.id}
                className="flex items-center justify-between border-b border-border pb-2 text-sm last:border-0"
              >
                <span>
                  {tenant.name}
                  <span className="text-text-secondary">
                    {" "}
                    · {new Date(tenant.createdAt).toLocaleDateString()}
                  </span>
                </span>

                <span className="text-text-secondary">
                  {tenant.planName} · {tenant.subscriptionStatus}
                </span>
              </div>
            ))}

            {!overview.recentTenants.length && (
              <p className="text-sm text-text-secondary">No shops yet.</p>
            )}
          </div>
        </div>

        <div className="sai-card">
          <div className="flex items-center justify-between">
            <h3 className="sai-section-title">Newest Users</h3>

            <Link
              href="/admin/users"
              className="text-sm font-medium text-primary"
            >
              View all
            </Link>
          </div>

          <div className="mt-4 space-y-3">
            {overview.recentUsers.map((user) => (
              <div
                key={user.id}
                className="flex items-center justify-between border-b border-border pb-2 text-sm last:border-0"
              >
                <span>{user.name || user.email}</span>

                <span className="text-text-secondary">
                  {new Date(user.createdAt).toLocaleDateString()}
                </span>
              </div>
            ))}

            {!overview.recentUsers.length && (
              <p className="text-sm text-text-secondary">No users yet.</p>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

function AdminStatCard({ title, value, description }) {
  return (
    <div className="sai-card">
      <p className="text-sm text-text-secondary">{title}</p>

      <h3 className="mt-3 text-3xl font-bold text-text-primary">{value}</h3>

      <p className="mt-2 text-sm text-text-muted">{description}</p>
    </div>
  );
}

export const dynamic = "force-dynamic";
