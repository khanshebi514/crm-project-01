export async function createSupplier(payload) {
  const response = await fetch("/api/suppliers", {
    method: "POST",

    headers: {
      "Content-Type": "application/json",
    },

    body: JSON.stringify(payload),
  });

  const data = await response.json();

  if (!response.ok || !data.success) {
    throw new Error(data.message || "Failed to create supplier");
  }

  return data.supplier;
}

export async function getSuppliers() {
  const response = await fetch("/api/suppliers");

  const data = await response.json();

  if (!response.ok || !data.success) {
    throw new Error(data.message || "Failed to fetch suppliers");
  }

  return data.suppliers;
}

export async function getSupplierById(id) {
  const response = await fetch(`/api/suppliers/${id}`);

  const data = await response.json();

  if (!response.ok || !data.success) {
    throw new Error(data.message || "Failed to fetch supplier");
  }

  return data.supplier;
}

export async function updateSupplier(id, payload) {
  const response = await fetch(`/api/suppliers/${id}`, {
    method: "PATCH",

    headers: {
      "Content-Type": "application/json",
    },

    body: JSON.stringify(payload),
  });

  const data = await response.json();

  if (!response.ok || !data.success) {
    throw new Error(data.message || "Failed to update supplier");
  }

  return data.supplier;
}

export async function deleteSupplier(id) {
  const response = await fetch(`/api/suppliers/${id}`, {
    method: "DELETE",
  });

  const data = await response.json();

  if (!response.ok || !data.success) {
    throw new Error(data.message || "Failed to delete supplier");
  }

  return true;
}
