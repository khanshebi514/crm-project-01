import MobileMenu from "@/components/layout/MobileMenu";

import SyncStatusIndicator from "@/components/offline/SyncStatusIndicator";
import TenantSwitcher from "@/components/auth/TenantSwitcher";

export default function AppHeader({ title, subtitle, navigation }) {
  return (
    <header
      className="
      border-b
      border-border
      bg-surface
      px-4
      py-4
      sm:px-6
    "
    >
      <div
        className="
        flex
        items-center
        justify-between
        gap-3
      "
      >
        <div className="flex min-w-0 items-center gap-4">
          <MobileMenu>{navigation}</MobileMenu>

          <div className="min-w-0">
            <h1
              className="
              truncate
              text-xl
              font-semibold
              text-text-primary
            "
            >
              {title}
            </h1>

            <p
              className="
              hidden
              text-sm
              text-text-secondary
              sm:block
            "
            >
              {subtitle}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-3">
          <TenantSwitcher />
          <SyncStatusIndicator />
        </div>
      </div>
    </header>
  );
}
