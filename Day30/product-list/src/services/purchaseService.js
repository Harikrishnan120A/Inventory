import api from "../api";

export async function getPurchases() {
  const response = await api.get("/Purchases");
  return response.data;
}

export async function createPurchase(purchase) {
  const response = await api.post("/Purchases", purchase);
  return response.data;
}
