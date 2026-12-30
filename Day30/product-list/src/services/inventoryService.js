import api from "../api";

export async function getInventory() {
  const response = await api.get("/inventory");
  return response.data;
}

export async function getLowStock(threshold = 10) {
  const response = await api.get("/inventory/low-stock", {
    params: { threshold },
  });
  return response.data;
}
