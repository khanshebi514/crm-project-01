export async function getInventory() {
  const response = await fetch("/api/inventory");

  const data = await response.json();

  if (!response.ok || !data.success) {
    throw new Error(data.message || "Failed to fetch inventory");
  }

  return data;
}

export async function adjustStock(payload) {
  const response = await fetch("/api/inventory/adjust", {
    method: "POST",

    headers: {
      "Content-Type": "application/json",
    },

    body: JSON.stringify(payload),
  });

  const data = await response.json();

  if (!response.ok || !data.success) {
    throw new Error(data.message || "Failed to adjust stock");
  }

  return data.movement;
}
