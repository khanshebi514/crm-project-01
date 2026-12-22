"use client";

export default function SupplierList({ suppliers, onEdit, onDelete }) {
  if (!suppliers.length) {
    return (
      <div className="sai-card p-8 text-center text-sm text-text-secondary">
        No suppliers yet. Add your first supplier to start recording purchases.
      </div>
    );
  }

  return (
    <div className="sai-card overflow-x-auto">
      <table className="w-full min-w-[640px] text-sm">
        <thead>
          <tr className="border-b border-border bg-surface-secondary text-left">
            <th className="px-4 py-3 font-medium">Supplier</th>
            <th className="px-4 py-3 font-medium">Phone</th>
            <th className="px-4 py-3 font-medium">Email</th>
            <th className="px-4 py-3 text-right font-medium">
              Opening Balance
            </th>
            <th className="px-4 py-3 font-medium">Status</th>
            <th className="px-4 py-3 text-right font-medium">Actions</th>
          </tr>
        </thead>

        <tbody>
          {suppliers.map((supplier) => (
            <tr
              key={supplier.id}
              className="border-b border-border last:border-0 hover:bg-surface-secondary"
            >
              <td className="px-4 py-3 font-medium text-text-primary">
                {supplier.name}
              </td>

              <td className="px-4 py-3">{supplier.phone || "—"}</td>

              <td className="px-4 py-3">{supplier.email || "—"}</td>

              <td className="px-4 py-3 text-right">
                Rs {Number(supplier.openingBalance).toLocaleString()}
              </td>

              <td className="px-4 py-3">
                {supplier.isActive ? "Active" : "Inactive"}
              </td>

              <td className="px-4 py-3 text-right">
                <div className="flex justify-end gap-2">
                  <button
                    onClick={() => onEdit(supplier)}
                    className="rounded-md border border-border px-3 py-1.5 text-xs"
                  >
                    Edit
                  </button>

                  <button
                    onClick={() => onDelete(supplier)}
                    className="rounded-md border border-border px-3 py-1.5 text-xs text-red-600"
                  >
                    Delete
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
