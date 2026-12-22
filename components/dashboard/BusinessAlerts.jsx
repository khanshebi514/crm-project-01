import Link from "next/link";

export default function BusinessAlerts({ lowStockProducts = [], stats = {} }) {
  const lowStockCount = lowStockProducts.length;

  const lowStockNames = lowStockProducts
    .slice(0, 3)
    .map((product) => product.name)
    .join(", ");

  const alerts = [
    ...(stats.unpaidSalesCount > 0
      ? [
          {
            title: `Pending Payments — ${stats.unpaidSalesCount} sale${stats.unpaidSalesCount > 1 ? "s" : ""} unpaid`,
            description: `Rs ${Number(stats.unpaidSalesTotal || 0).toLocaleString("en-PK")} is still due from customers. Open Customers to collect khata payments.`,
            href: "/dashboard/customers",
            linkLabel: "View Customers →",
          },
        ]
      : []),

    ...(lowStockCount > 0
      ? [
          {
            title: `Low Stock — ${lowStockCount} product${lowStockCount > 1 ? "s" : ""} below minimum`,
            description: `${lowStockNames}${lowStockCount > 3 ? " and more" : ""} need restocking. Open Inventory to review and adjust stock.`,
            href: "/dashboard/inventory",
          },
        ]
      : []),

  ];

  return (
    <section className="mt-8">
      <div className="sai-card">
        <h3 className="sai-section-title">Needs Attention</h3>

        <div className="mt-4 space-y-3">
          {alerts.length === 0 && (
            <p className="text-sm text-text-secondary">
              All clear — no pending dues and no low stock right now.
            </p>
          )}
          {alerts.map((alert) => (
            <div
              key={alert.title}
              className="
                rounded-lg
                border
                border-border
                bg-surface-secondary
                p-4
              "
            >
              <p
                className="
                font-medium
                text-text-primary
              "
              >
                {alert.title}
              </p>

              <p
                className="
                mt-1
                text-sm
                text-text-secondary
              "
              >
                {alert.description}
              </p>

              {alert.href && (
                <Link
                  href={alert.href}
                  className="mt-2 inline-block text-sm font-medium text-primary"
                >
                  {alert.linkLabel || "View Inventory →"}
                </Link>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
