import api from "../api";

export async function getSales() {
  const response = await api.get("/Sales");
  return response.data;
}

export async function createSale(sale) {
  const response = await api.post("/Sales", sale);
  return response.data;
}
