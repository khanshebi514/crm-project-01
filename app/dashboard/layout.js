import { redirect } from "next/navigation";

import { getSessionCookie } from "@/lib/auth/cookies";
import { resolveSession } from "@/lib/auth/auth";

import { requireBusinessUser } from "@/lib/auth/route-access";

import AppHeader from "@/components/layout/AppHeader";
import AnnouncementBanner from "@/components/layout/AnnouncementBanner";
import CacheBootstrap from "@/components/offline/CacheBootstrap";
import Sidebar from "@/components/layout/Sidebar";
import BusinessNavigation from "@/components/navigation/BusinessNavigation";

import { resolveTenantContext } from "@/lib/tenancy/tenant-context";

export default async function DashboardLayout({ children }) {
  const token = await getSessionCookie();

  if (!token) {
    redirect("/login");
  }

  try {
    await requireBusinessUser(token);
  } catch {
    redirect("/login");
  }

  const session = await resolveSession(token);

  // The shell must render even when the subscription has ended, so the
  // user sees a clear renewal message instead of a crashed app — the
  // billing page lives inside this same layout.
  const tenantContext = await resolveTenantContext({
    authenticatedUserId: session.user.id,

    activeTenantId: session.activeTenantId,

    allowExpiredSubscription: true,
  });

  const tenantName = tenantContext.tenant.name;

  const subscriptionExpired = Boolean(tenantContext.subscriptionExpired);

  return (
    <section className="min-h-screen bg-surface-secondary">
      <CacheBootstrap />

      <div className="flex min-w-0">
        <Sidebar>
          <BusinessNavigation />
        </Sidebar>

        <div className="min-w-0 flex-1">
          <AppHeader
            title={tenantName}
            subtitle="Manage your business operations"
            navigation={<BusinessNavigation />}
          />

          <AnnouncementBanner />

          {subscriptionExpired && (
            <div className="px-4 pt-4 lg:px-6">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3">
                <p className="text-sm text-red-800">
                  <strong>Your subscription has ended.</strong> The shop is
                  paused — renew your plan to keep selling.
                </p>

                <a
                  href="/dashboard/billing"
                  className="rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground"
                >
                  Renew Now
                </a>
              </div>
            </div>
          )}

          <main className="sai-page">{children}</main>
        </div>
      </div>
    </section>
  );
}
