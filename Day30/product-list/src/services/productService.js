import api from "../api";

export async function getProduct(id) {
  const response = await api.get(`/Products/${id}`);
  return response.data;
}

export async function getProducts(page = 1, pageSize = 10) {
  const response = await api.get("/Products", {
    params: { page, pageSize },
  });
  return response.data;
}

export async function createProduct(product) {
  const response = await api.post("/Products", product);
  return response.data;
}

export async function updateProduct(id, product) {
  const response = await api.put(`/Products/${id}`, product);
  return response.data;
}

export async function deleteProduct(id) {
  await api.delete(`/Products/${id}`);
}
