"use client";

import { useState } from "react";

export default function SupplierForm({ initial = null, onSubmit, onCancel }) {
  const [form, setForm] = useState({
    name: initial?.name ?? "",
    phone: initial?.phone ?? "",
    email: initial?.email ?? "",
    openingBalance: initial ? Number(initial.openingBalance) : 0,
  });

  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");

  function update(field, value) {
    setForm({
      ...form,

      [field]: value,
    });
  }

  async function handleSubmit(e) {
    e.preventDefault();

    setError("");

    setSaving(true);

    try {
      await onSubmit({
        ...form,

        openingBalance: Number(form.openingBalance) || 0,
      });
    } catch (err) {
      setError(err.message || "Failed to save supplier");

      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <input
        placeholder="Supplier name"
        value={form.name}
        onChange={(e) => update("name", e.target.value)}
        className="sai-input"
        required
      />

      <input
        placeholder="Phone"
        value={form.phone}
        onChange={(e) => update("phone", e.target.value)}
        className="sai-input"
      />

      <input
        placeholder="Email (optional)"
        value={form.email}
        onChange={(e) => update("email", e.target.value)}
        className="sai-input"
      />

      {!initial && (
        <input
          type="number"
          min="0"
          step="0.01"
          placeholder="Opening balance (payable)"
          value={form.openingBalance}
          onChange={(e) => update("openingBalance", e.target.value)}
          className="sai-input"
        />
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="flex gap-3">
        <button
          type="submit"
          disabled={saving}
          className="rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground disabled:opacity-60"
        >
          {saving ? "Saving..." : initial ? "Update Supplier" : "Save Supplier"}
        </button>

        <button
          type="button"
          onClick={onCancel}
          className="rounded-md border border-border px-4 py-2 text-sm"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
