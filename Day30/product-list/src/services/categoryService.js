import api from "../api";

export async function getCategories() {
  const response = await api.get("/Categories");
  return response.data;
}

export async function createCategory(category) {
  const response = await api.post("/Categories", category);
  return response.data;
}

export async function updateCategory(id, category) {
  const response = await api.put(`/Categories/${id}`, category);
  return response.data;
}

export async function deleteCategory(id) {
  await api.delete(`/Categories/${id}`);
}
