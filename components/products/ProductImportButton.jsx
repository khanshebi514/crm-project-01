"use client";

import { useState } from "react";

import { useRouter } from "next/navigation";

import { useToast } from "@/context/ToastProvider";
import { refreshCacheForSession } from "@/lib/offline/cache/cache-store";

export default function ProductImportButton() {
  const toast = useToast();

  const router = useRouter();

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

      const response = await fetch("/api/products/import", {
        method: "POST",

        body: formData,
      });

      const data = await response.json();

      if (!data.success) {
        throw new Error(data.message);
      }

      const report = data.report ?? {};

      const created = report.created ?? 0;

      const updated = report.updated ?? 0;

      const failed = report.failed ?? 0;

      const firstErrors = (report.errors || [])
        .slice(0, 3)
        .map((e) => `Row ${e.row}: ${(e.errors || [e.error]).join(", ")}`)
        .join(" · ");

      toast.success(
        `Import complete: ${created} added, ${updated} updated${failed ? `, ${failed} failed. ${firstErrors}` : ""}`,
      );

      refreshCacheForSession("products");
      router.refresh();
    } catch (error) {
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <label
      className="
      cursor-pointer
      rounded-md
      border
      px-4
      py-2
      text-sm
      "
    >
      {loading ? "Uploading..." : "Import Products"}

      <input
        type="file"
        accept=".xlsx,.csv"
        onChange={handleImport}
        className="hidden"
      />
    </label>
  );
}
