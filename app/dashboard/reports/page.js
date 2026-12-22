import Link from "next/link";

import { getSessionCookie } from "@/lib/auth/cookies";
import { resolveSession } from "@/lib/auth/auth";

import { getSalesReport } from "@/lib/reports/report-query";
import { getLowStockProducts } from "@/lib/inventory/stock-service";

const RANGES = [
  { days: 7, label: "Last 7 days" },
  { days: 30, label: "Last 30 days" },
  { days: 90, label: "Last 90 days" },
];

export default async function ReportsPage({ searchParams }) {
  const token = await getSessionCookie();

  const session = await resolveSession(token);

  const params = await searchParams;

  const days = Number(params?.days) || 30;

  const report = await getSalesReport(session.activeTenantId, days);

  const lowStock = await getLowStockProducts(session.activeTenantId);

  const maxDaily = Math.max(...report.daily.map((d) => d.total), 1);

  return (
    <div className="space-y-6">
      <section className="sai-page-header">
        <h1 className="text-2xl font-bold">Reports</h1>

        <p className="sai-page-description">
          Sales performance, best sellers and dues for your business.
        </p>
      </section>

      <div className="flex flex-wrap gap-2">
        {RANGES.map((range) => (
          <Link
            key={range.days}
            href={`/dashboard/reports?days=${range.days}`}
            className={`rounded-md px-4 py-2 text-sm ${
              report.days === range.days
                ? "bg-primary text-primary-foreground"
                : "border border-border"
            }`}
          >
            {range.label}
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="sai-card p-4">
          <p className="text-sm text-text-secondary">Total Sales</p>
          <p className="mt-1 text-2xl font-bold">{report.totalSales}</p>
        </div>

        <div className="sai-card p-4">
          <p className="text-sm text-text-secondary">Revenue</p>
          <p className="mt-1 text-2xl font-bold">
            Rs {report.totalRevenue.toLocaleString()}
          </p>
        </div>

        <div className="sai-card p-4">
          <p className="text-sm text-text-secondary">Collected</p>
          <p className="mt-1 text-2xl font-bold text-green-600">
            Rs {report.totalCollected.toLocaleString()}
          </p>
        </div>

        <div className="sai-card p-4">
          <p className="text-sm text-text-secondary">Still Due</p>
          <p className="mt-1 text-2xl font-bold text-red-600">
            Rs {report.totalDue.toLocaleString()}
          </p>
        </div>
      </div>

      <section className="sai-card p-5">
        <h3 className="sai-section-title">Daily Revenue</h3>

        <div className="mt-4 space-y-2">
          {report.daily.map((day) => (
            <div key={day.date} className="flex items-center gap-3 text-sm">
              <span className="w-24 shrink-0 text-text-secondary">
                {day.date}
              </span>

              <div className="h-4 flex-1 rounded bg-surface-secondary">
                <div
                  className="h-4 rounded bg-primary"
                  style={{
                    width: `${Math.round((day.total / maxDaily) * 100)}%`,
                  }}
                />
              </div>

              <span className="w-24 shrink-0 text-right font-medium">
                Rs {day.total.toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="sai-card p-5">
          <h3 className="sai-section-title">Top Products</h3>

          <div className="mt-4 space-y-2">
            {report.topProducts.map((product) => (
              <div
                key={product.productId}
                className="flex items-center justify-between border-b border-border pb-2 text-sm last:border-0"
              >
                <span>
                  <strong>{product.name}</strong>
                  <span className="text-text-secondary">
                    {" "}
                    · {product.quantity} sold
                  </span>
                </span>

                <span className="font-medium">
                  Rs {product.revenue.toLocaleString()}
                </span>
              </div>
            ))}

            {report.topProducts.length === 0 && (
              <p className="text-sm text-text-secondary">
                No sales in this period yet.
              </p>
            )}
          </div>
        </section>

        <section className="sai-card p-5">
          <h3 className="sai-section-title">Top Customers</h3>

          <div className="mt-4 space-y-2">
            {report.topCustomers.map((customer) => (
              <div
                key={customer.customerId}
                className="flex items-center justify-between border-b border-border pb-2 text-sm last:border-0"
              >
                <strong>{customer.name}</strong>

                <span className="font-medium">
                  Rs {customer.revenue.toLocaleString()}
                </span>
              </div>
            ))}

            {report.topCustomers.length === 0 && (
              <p className="text-sm text-text-secondary">
                No customer sales in this period yet.
              </p>
            )}
          </div>
        </section>
      </div>

      <section className="sai-card p-5">
        <h3 className="sai-section-title">Low Stock Needs Attention</h3>

        <div className="mt-4 space-y-2">
          {lowStock.slice(0, 10).map((product) => (
            <div
              key={product.id}
              className="flex items-center justify-between border-b border-border pb-2 text-sm last:border-0"
            >
              <strong>{product.name}</strong>

              <span className="text-amber-600">
                {product.balance} left (minimum {product.minimumStock})
              </span>
            </div>
          ))}

          {lowStock.length === 0 && (
            <p className="text-sm text-text-secondary">
              Nothing is below its minimum stock level. 
            </p>
          )}
        </div>

        <Link
          href="/dashboard/inventory"
          className="mt-3 inline-block text-sm font-medium text-primary"
        >
          Open Inventory →
        </Link>
      </section>
    </div>
  );
}
