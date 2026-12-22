"use client";

import { useEffect, useState } from "react";

import {
  getSuppliers,
  createSupplier,
  updateSupplier,
  deleteSupplier,
} from "@/lib/suppliers/supplier-client";

import SupplierList from "@/components/suppliers/SupplierList";
import SupplierForm from "@/components/suppliers/SupplierForm";
import SupplierImportButton from "@/components/suppliers/SupplierImportButton";
import Modal from "@/components/ui/Modal";
import ConfirmModal from "@/components/ui/ConfirmModal";

export default function SuppliersPage() {
  const [suppliers, setSuppliers] = useState([]);

  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");

  const [formOpen, setFormOpen] = useState(false);

  const [editing, setEditing] = useState(null);

  const [deleting, setDeleting] = useState(null);

  const [deleteLoading, setDeleteLoading] = useState(false);

  async function loadSuppliers() {
    try {
      const data = await getSuppliers();

      setSuppliers(data);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadSuppliers();
  }, []);

  async function handleSubmit(data) {
    if (editing) {
      await updateSupplier(editing.id, data);
    } else {
      await createSupplier(data);
    }

    setFormOpen(false);

    setEditing(null);

    loadSuppliers();
  }

  async function handleDelete() {
    if (!deleting) {
      return;
    }

    setDeleteLoading(true);

    try {
      await deleteSupplier(deleting.id);

      setDeleting(null);

      loadSuppliers();
    } finally {
      setDeleteLoading(false);
    }
  }

  const filteredSuppliers = suppliers.filter((supplier) =>
    supplier.name.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <div className="space-y-6">
      <section className="sai-page-header">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-2xl font-bold">Suppliers</h1>

          <div className="flex items-center gap-2">
            <SupplierImportButton onImported={loadSuppliers} />

            <button
              onClick={() => {
                setEditing(null);

                setFormOpen(true);
              }}
              className="rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground"
            >
              Add Supplier
            </button>
          </div>
        </div>

        <p className="sai-page-description">
          Manage suppliers you purchase stock from.
        </p>
      </section>

      <input
        placeholder="Search suppliers..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="sai-input max-w-sm"
      />

      {loading ? (
        <p className="text-sm text-text-secondary">Loading suppliers...</p>
      ) : (
        <SupplierList
          suppliers={filteredSuppliers}
          onEdit={(supplier) => {
            setEditing(supplier);

            setFormOpen(true);
          }}
          onDelete={(supplier) => setDeleting(supplier)}
        />
      )}

      <Modal
        open={formOpen}
        onClose={() => {
          setFormOpen(false);

          setEditing(null);
        }}
        title={editing ? "Edit Supplier" : "Add Supplier"}
      >
        <SupplierForm
          initial={editing}
          onSubmit={handleSubmit}
          onCancel={() => {
            setFormOpen(false);

            setEditing(null);
          }}
        />
      </Modal>

      <ConfirmModal
        open={!!deleting}
        title="Delete Supplier"
        description={`Delete "${deleting?.name}"? This supplier will be removed from your lists.`}
        confirmText="Delete"
        danger
        loading={deleteLoading}
        onConfirm={handleDelete}
        onClose={() => setDeleting(null)}
      />
    </div>
  );
}
