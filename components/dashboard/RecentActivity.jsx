import Link from "next/link";

// Real activity from getRecentActivity (MEDIUM #26) — no placeholders.
export default function RecentActivity({ activities = [] }) {
  return (
    <section className="mt-8">
      <div className="sai-card">
        <h3 className="sai-section-title">Recent Activity</h3>

        <div className="mt-4 space-y-3">
          {activities.length === 0 && (
            <p className="text-sm text-text-secondary">
              No activity yet — your sales, payments and stock changes will
              appear here.
            </p>
          )}

          {activities.map((activity) => (
            <Link
              key={activity.id}
              href={activity.href || "/dashboard"}
              className="block rounded-lg border border-border p-4"
            >
              <div className="flex items-center justify-between gap-3">
                <p className="font-medium text-text-primary">
                  {activity.title}
                </p>
                <p className="shrink-0 text-xs text-text-muted">
                  {new Date(activity.at).toLocaleString("en-PK", {
                    day: "numeric",
                    month: "short",
                    hour: "numeric",
                    minute: "2-digit",
                  })}
                </p>
              </div>
              <p className="mt-1 text-sm text-text-secondary">
                {activity.description}
              </p>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
