"use client";

import { useState } from "react";

import { useToast } from "@/context/ToastProvider";

export default function SupplierImportButton({ onImported }) {
  const toast = useToast();

  const [loading, setLoading] = useState(false);

  async function handleImport(e) {
    const file = e.target.files[0];

    if (!file) {
      return;
    }

    try {
      setLoading(true);

      const formData = new FormData();

      formData.append("file", file);

      const response = await fetch("/api/suppliers/import", {
        method: "POST",

        body: formData,
      });

      const data = await response.json();

      if (!data.success) {
        throw new Error(data.message);
      }

      const { created, skipped, errors = [] } = data.report;

      toast.success(
        `Import complete: ${created} suppliers added${skipped ? `, ${skipped} skipped. ${errors.slice(0, 3).map((e) => `Row ${e.row}: ${e.message}`).join(" · ")}` : ""}`,
      );

      if (onImported) {
        onImported();
      }
    } catch (error) {
      toast.error(error.message);
    } finally {
      setLoading(false);

      e.target.value = "";
    }
  }

  function downloadTemplate() {
    const csv =
      "Name,Phone,Email,Opening Balance\nLahore Traders,03007654321,info@lahoretraders.pk,0\nKarachi Wholesale,03211234567,,25000\n";

    const blob = new Blob([csv], { type: "text/csv" });

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;

    link.download = "suppliers-import-template.csv";

    link.click();

    URL.revokeObjectURL(url);
  }

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={downloadTemplate}
        className="rounded-md border border-border px-3 py-2 text-sm"
      >
        Template
      </button>

      <label className="cursor-pointer rounded-md border border-border px-4 py-2 text-sm">
        {loading ? "Importing..." : "Import Suppliers"}

        <input
          type="file"
          accept=".xlsx,.csv"
          onChange={handleImport}
          className="hidden"
        />
      </label>
    </div>
  );
}
