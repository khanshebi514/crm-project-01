import { listAuditLogs } from "@/lib/admin/admin-service";

export default async function AdminAuditPage() {
  const logs = await listAuditLogs();

  return (
    <div>
      <section className="sai-page-header">
        <h2 className="sai-page-title">Audit Logs</h2>

        <p className="sai-page-description">
          What the platform admin changed, and when — subscription updates,
          suspensions, announcements, and activations are recorded here.
        </p>
      </section>

      <section className="sai-card overflow-x-auto p-0">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border bg-surface-secondary text-left">
              <th className="px-4 py-3">When</th>
              <th className="px-4 py-3">Admin</th>
              <th className="px-4 py-3">Action</th>
              <th className="px-4 py-3">Details</th>
            </tr>
          </thead>

          <tbody>
            {logs.map((log) => (
              <tr key={log.id} className="border-b border-border last:border-0">
                <td className="px-4 py-3 text-text-secondary">
                  {new Date(log.createdAt).toLocaleString()}
                </td>

                <td className="px-4 py-3">{log.adminEmail}</td>

                <td className="px-4 py-3">
                  {log.action} · {log.entityType}
                </td>

                <td className="px-4 py-3 text-text-secondary">
                  {log.description || "—"}
                </td>
              </tr>
            ))}

            {!logs.length && (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-center text-text-secondary">
                  No admin actions recorded yet.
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
