"use client";
import CustomerExportButton from "@/components/customers/CustomerExportButton";

import { useEffect, useState } from "react";

import {
  getCustomers,
  createCustomer,
} from "@/lib/customers/customer-client";

import {
  readCache,
  refreshCustomersCache,
} from "@/lib/offline/cache/cache-store";

import { getClientSession } from "@/lib/offline/cache/client-session";

import CustomerList from "@/components/customers/CustomerList";
import CustomerForm from "@/components/customers/CustomerForm";
import CustomerSearch from "@/components/customers/CustomerSearch";
import CustomerImportButton from "@/components/customers/CustomerImportButton";

export default function CustomersPage() {
  const [customers, setCustomers] = useState([]);

  const [showForm, setShowForm] = useState(false);

  const [search, setSearch] = useState("");

  const [formError, setFormError] = useState("");

  // Speed Pass — cache-first: paint the local cache instantly (works
  // offline too), then refresh from the API in the background and swap
  // in the server's rows (which also rewrites the cache).
  async function loadCustomers() {
    const session = await getClientSession();

    if (session?.tenantId) {
      const cached = await readCache("customers", session.tenantId);

      if (cached.length) {
        setCustomers(cached);
      }

      try {
        const fresh = await refreshCustomersCache(session.tenantId);

        setCustomers(fresh);
      } catch (error) {
        // Offline: keep showing the cache.
        console.error("Customer refresh failed", error);
      }

      return;
    }

    // No session (should not happen inside the dashboard) — fall back
    // to the plain API read.
    setCustomers(await getCustomers());
  }

  useEffect(() => {
    loadCustomers();
  }, []);

  async function handleCreate(data) {
    try {
      setFormError("");

      await createCustomer(data);

      setShowForm(false);

      loadCustomers();
    } catch (error) {
      // Keep the form open and show the reason instead of failing
      // silently (duplicate phone, validation, expired plan, …).
      setFormError(error.message || "Customer could not be created.");
    }
  }

  const filteredCustomers = customers.filter((customer) =>
    customer.name.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <div className="space-y-6">
      <section className="sai-page-header">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold">Customers</h1>

          <CustomerExportButton />
        </div>

        <p className="sai-page-description">
          Manage customers and khata records.
        </p>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <CustomerSearch value={search} onChange={setSearch} />

        <CustomerImportButton onImported={loadCustomers} />

        <button
          onClick={() => {
            setFormError("");

            setShowForm(true);
          }}
          className="
rounded-md
bg-primary
px-4
py-2
text-sm
text-primary-foreground
"
        >
          + Add Customer
        </button>
      </div>

      {showForm && formError && (
        <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {formError}
        </p>
      )}

      {showForm && (
        <CustomerForm
          onSubmit={handleCreate}
          onCancel={() => setShowForm(false)}
        />
      )}

      <CustomerList customers={filteredCustomers} />
    </div>
  );
}
