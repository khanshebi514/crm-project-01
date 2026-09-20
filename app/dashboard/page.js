import BusinessOverview from "@/components/dashboard/BusinessOverview";
import QuickActions from "@/components/dashboard/QuickActions";
import BusinessAlerts from "@/components/dashboard/BusinessAlerts";
import RecentActivity from "@/components/dashboard/RecentActivity";

import { getDashboardStats } from "@/lib/dashboard/dashboard-query";

import { getSessionCookie } from "@/lib/auth/cookies";
import { resolveSession } from "@/lib/auth/auth";

export default async function DashboardPage() {
  const token = await getSessionCookie();

  const session = await resolveSession(token);

  const stats = await getDashboardStats({
    tenantId: session.activeTenantId,
  });

  return (
    <div>
      {/* Page Header */}
      <section className="sai-page-header">
        <p className="sai-page-description">
          Manage your daily business activities quickly and easily.
        </p>
      </section>

      {/* Business Overview */}
      <section>
        <BusinessOverview stats={stats} />
      </section>

      {/* Quick Actions */}
      <section>
        <QuickActions />
      </section>

      {/* Alerts */}
      <section>
        <BusinessAlerts />
      </section>

      {/* Recent Activity */}
      <section>
        <RecentActivity />
      </section>
    </div>
  );
}
