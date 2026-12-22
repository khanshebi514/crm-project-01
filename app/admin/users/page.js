import { listAdminUsers } from "@/lib/admin/admin-service";

import ToggleActiveButton from "@/components/admin/ToggleActiveButton";

export default async function AdminUsersPage({ searchParams }) {
  const params = await searchParams;

  const q = params?.q || "";

  const users = await listAdminUsers(q);

  return (
    <div>
      <section className="sai-page-header">
        <h2 className="sai-page-title">Users</h2>

        <p className="sai-page-description">
          Every registered account on the platform, the shops they belong to,
          and their access state.
        </p>
      </section>

      <form className="mb-5 flex max-w-md gap-2" action="/admin/users">
        <input
          name="q"
          defaultValue={q}
          placeholder="Search by name or email"
          className="sai-input flex-1"
        />

        <button className="rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground">
          Search
        </button>
      </form>

      <section className="sai-card overflow-x-auto p-0">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border bg-surface-secondary text-left">
              <th className="px-4 py-3">User</th>
              <th className="px-4 py-3">Shops</th>
              <th className="px-4 py-3">Joined</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>

          <tbody>
            {users.map((user) => (
              <tr key={user.id} className="border-b border-border last:border-0">
                <td className="px-4 py-3">
                  <p className="font-medium">
                    {user.name || "—"}
                    {user.isPlatformAdmin && (
                      <span className="ml-2 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
                        ADMIN
                      </span>
                    )}
                  </p>

                  <p className="text-text-secondary">{user.email}</p>
                </td>

                <td className="px-4 py-3 text-text-secondary">
                  {user.shops.length
                    ? user.shops
                        .map((s) => `${s.tenantName} (${s.role})`)
                        .join(", ")
                    : "—"}
                </td>

                <td className="px-4 py-3 text-text-secondary">
                  {new Date(user.createdAt).toLocaleDateString()}
                </td>

                <td className="px-4 py-3">
                  {user.isActive ? "Active" : "Deactivated"}
                </td>

                <td className="px-4 py-3 text-right">
                  <ToggleActiveButton
                    endpoint={`/api/admin/users/${user.id}`}
                    isActive={user.isActive}
                    labels={{ on: "Activate", off: "Deactivate" }}
                  />
                </td>
              </tr>
            ))}

            {!users.length && (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-text-secondary">
                  No users found.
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
