
import { useCallback, useEffect, useState } from "react";
import api from "../api";
import { getApiErrorMessage } from "../apiError";

async function requestProducts() {
  const response = await api.get("/Products");
  const products = Array.isArray(response.data) ? response.data : response.data?.products;

  if (!Array.isArray(products)) {
    throw new Error("The products endpoint returned an unexpected response.");
  }

  return products;
}

async function requestCategories() {
  const response = await api.get("/Categories");

  if (!Array.isArray(response.data)) {
    throw new Error("The categories endpoint returned an unexpected response.");
  }

  return response.data;
}

function ProductList() {
  const [products, setProducts] = useState([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [productsError, setProductsError] = useState("");
  const [categories, setCategories] = useState([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [categoriesError, setCategoriesError] = useState("");
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [stock, setStock] = useState("");
  const [adding, setAdding] = useState(false);
  const [categoryId, setCategoryId] = useState("");
  const [deletingIds, setDeletingIds] = useState(() => new Set());
  const [editingProduct, setEditingProduct] = useState(null);
  const [updating, setUpdating] = useState(false);
  const [actionError, setActionError] = useState("");
  const [formError, setFormError] = useState("");

  const loadProducts = useCallback(async () => {
    setProductsLoading(true);
    setProductsError("");

    try {
      setProducts(await requestProducts());
    } catch (error) {
      setProductsError(getApiErrorMessage(error, "Failed to load products."));
    } finally {
      setProductsLoading(false);
    }
  }, []);

  const loadCategories = useCallback(async () => {
    setCategoriesLoading(true);
    setCategoriesError("");

    try {
      setCategories(await requestCategories());
    } catch (error) {
      setCategoriesError(getApiErrorMessage(error, "Failed to load categories."));
    } finally {
      setCategoriesLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    requestProducts()
      .then((result) => {
        if (active) {
          setProducts(result);
        }
      })
      .catch((error) => {
        if (active) {
          setProductsError(getApiErrorMessage(error, "Failed to load products."));
        }
      })
      .finally(() => {
        if (active) {
          setProductsLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;

    requestCategories()
      .then((result) => {
        if (active) {
          setCategories(result);
        }
      })
      .catch((error) => {
        if (active) {
          setCategoriesError(getApiErrorMessage(error, "Failed to load categories."));
        }
      })
      .finally(() => {
        if (active) {
          setCategoriesLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  async function handleAddProduct(e) {
    e.preventDefault();

    const trimmedName = name.trim();
    const numericPrice = Number(price);
    const numericStock = Number(stock);
    const numericCategoryId = Number(categoryId);

    if (!trimmedName || !Number.isFinite(numericPrice) || numericPrice <= 0) {
      setFormError("Enter a product name and a price greater than zero.");
      return;
    }

    if (!Number.isInteger(numericStock) || numericStock < 0) {
      setFormError("Stock must be a whole number greater than or equal to zero.");
      return;
    }

    if (!Number.isInteger(numericCategoryId) || numericCategoryId <= 0) {
      setFormError("Select a valid product category.");
      return;
    }

    try {
      setAdding(true);
      setActionError("");
      setFormError("");

      const newProduct = {
        name: trimmedName,
        price: numericPrice,
        stock: numericStock,
        categoryId: numericCategoryId,
      };

      const response = await api.post("/Products", newProduct);

      if (!response.data || response.data.id == null) {
        throw new Error("The API created the product but returned no product ID.");
      }

      setProducts((currentProducts) => [...currentProducts, response.data]);
      setName("");
      setPrice("");
      setStock("");
      setCategoryId("");
    } catch (error) {
      setActionError(getApiErrorMessage(error, "Failed to add product."));
    } finally {
      setAdding(false);
    }
  }

  async function handleDeleteProduct(id) {
    try {
      setDeletingIds((currentIds) => new Set(currentIds).add(id));
      setActionError("");

      await api.delete(`/Products/${id}`);

      setProducts((currentProducts) =>
        currentProducts.filter((product) => product.id !== id)
      );
    } catch (error) {
      setActionError(getApiErrorMessage(error, "Failed to delete product."));
    } finally {
      setDeletingIds((currentIds) => {
        const nextIds = new Set(currentIds);
        nextIds.delete(id);
        return nextIds;
      });
    }
  }

  function startEditingProduct(product) {
    const category = categories.find(
      (item) => item.id === product.categoryId || item.name === product.categoryName
    );

    setEditingProduct({
      id: product.id,
      name: product.name,
      price: String(product.price),
      stock: String(product.stock ?? ""),
      categoryId: String(product.categoryId ?? category?.id ?? ""),
      categoryName: product.categoryName,
    });
    setActionError("");
  }

  async function handleUpdateProduct(event) {
    event.preventDefault();

    const trimmedName = editingProduct.name.trim();
    const numericPrice = Number(editingProduct.price);
    const numericStock = Number(editingProduct.stock);
    const numericCategoryId = Number(editingProduct.categoryId);

    if (!trimmedName || !Number.isFinite(numericPrice) || numericPrice <= 0) {
      setActionError("Enter a product name and a price greater than zero.");
      return;
    }

    if (!Number.isInteger(numericStock) || numericStock < 0) {
      setActionError("Stock must be a whole number greater than or equal to zero.");
      return;
    }

    if (!Number.isInteger(numericCategoryId) || numericCategoryId <= 0) {
      setActionError("Select a valid product category.");
      return;
    }

    const productId = editingProduct.id;
    const updatedFields = {
      name: trimmedName,
      price: numericPrice,
      stock: numericStock,
      categoryId: numericCategoryId,
    };

    try {
      setUpdating(true);
      setActionError("");

      const response = await api.put(`/Products/${productId}`, updatedFields);
      const selectedCategory = categories.find(
        (category) => category.id === numericCategoryId
      );
      const savedProduct =
        response.data && typeof response.data === "object"
          ? {
              ...updatedFields,
              ...response.data,
              categoryName:
                response.data.categoryName ??
                selectedCategory?.name ??
                editingProduct.categoryName,
            }
          : {
              id: productId,
              ...updatedFields,
              categoryName: selectedCategory?.name ?? editingProduct.categoryName,
            };

      setProducts((currentProducts) =>
        currentProducts.map((product) =>
          product.id === productId ? savedProduct : product
        )
      );
      setEditingProduct(null);
    } catch (error) {
      setActionError(getApiErrorMessage(error, "Failed to update product."));
    } finally {
      setUpdating(false);
    }
  }

  return (
    <main className="page-main product-management">
      <header className="page-heading">
        <div>
          <p className="eyebrow">Inventory management</p>
          <h1>Product Management</h1>
          <p className="page-description">
            Manage your products using the connected inventory API.
          </p>
        </div>
        <span className="api-status">.NET API</span>
      </header>

      {actionError && (
        <div className="api-alert" role="alert">
          <span>{actionError}</span>
          <button
            aria-label="Dismiss error"
            className="alert-dismiss"
            onClick={() => setActionError("")}
            type="button"
          >
            ×
          </button>
        </div>
      )}

      <div className="management-grid">
        <section className="form-card management-form-card">
          <h2>Add a product</h2>
          <p className="panel-description">
            New products are saved directly to the backend.
          </p>

          <form className="product-form" onSubmit={handleAddProduct}>
            <div className="form-field">
              <label htmlFor="product-name">Product Name</label>
              <input
                autoComplete="off"
                id="product-name"
                maxLength="100"
                onChange={(event) => {
                  setName(event.target.value);
                  setFormError("");
                }}
                placeholder="e.g. Wireless keyboard"
                required
                value={name}
              />
            </div>

            <div className="form-field">
              <label htmlFor="product-price">Product Price (₹)</label>
              <input
                id="product-price"
                min="0.01"
                onChange={(event) => {
                  setPrice(event.target.value);
                  setFormError("");
                }}
                placeholder="0.00"
                required
                step="any"
                type="number"
                value={price}
              />
            </div>

            <div className="form-field">
              <label htmlFor="product-stock">Stock</label>
              <input
                id="product-stock"
                min="0"
                onChange={(event) => {
                  setStock(event.target.value);
                  setFormError("");
                }}
                placeholder="0"
                required
                step="1"
                type="number"
                value={stock}
              />
            </div>

            <div className="form-field">
              <label htmlFor="product-category">Category</label>
              <select
                disabled={categoriesLoading || categories.length === 0}
                id="product-category"
                onChange={(event) => {
                  setCategoryId(event.target.value);
                  setFormError("");
                }}
                required
                value={categoryId}
              >
                <option value="">
                  {categoriesLoading ? "Loading categories..." : "Select a category"}
                </option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
              {categoriesError && (
                <div className="category-error">
                  <span className="field-error" role="alert">{categoriesError}</span>
                  <button
                    className="retry-inline"
                    disabled={categoriesLoading}
                    onClick={loadCategories}
                    type="button"
                  >
                    {categoriesLoading ? "Retrying..." : "Retry"}
                  </button>
                </div>
              )}
              {!categoriesLoading && !categoriesError && categories.length === 0 && (
                <span className="field-hint">
                  No categories are available. Add a category in the backend first.
                </span>
              )}
            </div>

            {formError && <p className="form-error" role="alert">{formError}</p>}

            <button
              className="button button-primary form-submit"
              disabled={adding || categoriesLoading || categories.length === 0}
              type="submit"
            >
              {adding && <span className="spinner spinner-small" aria-hidden="true" />}
              {adding ? "Adding product..." : "Add Product"}
            </button>
          </form>
        </section>

        <section className="products-section" aria-labelledby="products-heading">
          <div className="section-heading">
            <div>
              <h2 id="products-heading">Products</h2>
              {!productsLoading && !productsError && (
                <p className="panel-description">
                  {products.length} {products.length === 1 ? "item" : "items"} in your inventory
                </p>
              )}
            </div>
            {!productsLoading && (
              <button
                className="button button-secondary refresh-button"
                disabled={productsLoading}
                onClick={loadProducts}
                type="button"
              >
                Refresh
              </button>
            )}
          </div>

          {productsLoading ? (
            <div className="loading-state" role="status" aria-live="polite">
              <span className="spinner" aria-hidden="true" />
              <span>Loading products...</span>
            </div>
          ) : productsError ? (
            <div className="api-error-state" role="alert">
              <p>{productsError}</p>
              <button className="button button-secondary" onClick={loadProducts} type="button">
                Try again
              </button>
            </div>
          ) : products.length === 0 ? (
            <div className="empty-state products-empty-state">
              <div className="empty-state-icon" aria-hidden="true">+</div>
              <h2>No products yet</h2>
              <p>Add your first product using the form.</p>
            </div>
          ) : (
            <div className="product-grid">
              {products.map((product) => (
                <article className="product-card api-product-card" key={product.id}>
                  {editingProduct?.id === product.id ? (
                    <form
                      className="product-form editing-product-form"
                      onSubmit={handleUpdateProduct}
                    >
                      <h3>Edit {product.name}</h3>
                      <div className="form-field">
                        <label htmlFor={`edit-name-${product.id}`}>Product Name</label>
                        <input
                          autoComplete="off"
                          id={`edit-name-${product.id}`}
                          maxLength="100"
                          onChange={(event) =>
                            setEditingProduct((current) => ({
                              ...current,
                              name: event.target.value,
                            }))
                          }
                          required
                          value={editingProduct.name}
                        />
                      </div>
                      <div className="form-field">
                        <label htmlFor={`edit-price-${product.id}`}>Price (₹)</label>
                        <input
                          id={`edit-price-${product.id}`}
                          min="0.01"
                          onChange={(event) =>
                            setEditingProduct((current) => ({
                              ...current,
                              price: event.target.value,
                            }))
                          }
                          required
                          step="any"
                          type="number"
                          value={editingProduct.price}
                        />
                      </div>
                      <div className="form-field">
                        <label htmlFor={`edit-stock-${product.id}`}>Stock</label>
                        <input
                          id={`edit-stock-${product.id}`}
                          min="0"
                          onChange={(event) =>
                            setEditingProduct((current) => ({
                              ...current,
                              stock: event.target.value,
                            }))
                          }
                          required
                          step="1"
                          type="number"
                          value={editingProduct.stock}
                        />
                      </div>
                      <div className="form-field">
                        <label htmlFor={`edit-category-${product.id}`}>Category</label>
                        <select
                          id={`edit-category-${product.id}`}
                          onChange={(event) =>
                            setEditingProduct((current) => ({
                              ...current,
                              categoryId: event.target.value,
                            }))
                          }
                          required
                          value={editingProduct.categoryId}
                        >
                          <option value="">Select a category</option>
                          {categories.map((category) => (
                            <option key={category.id} value={category.id}>
                              {category.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="edit-product-actions">
                        <button
                          className="button button-primary"
                          disabled={updating}
                          type="submit"
                        >
                          {updating ? "Saving..." : "Save changes"}
                        </button>
                        <button
                          className="button button-secondary"
                          disabled={updating}
                          onClick={() => setEditingProduct(null)}
                          type="button"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  ) : (
                    <>
                      <div className="product-card-heading">
                        <div className="product-icon" aria-hidden="true">
                          {product.name.charAt(0).toUpperCase()}
                        </div>
                        <span className="product-label">
                          {product.categoryName || "Product"}
                        </span>
                      </div>
                      <h3>{product.name}</h3>
                      <p className="product-price">
                        ₹{Number(product.price).toLocaleString("en-IN")}
                      </p>
                      <p className="product-stock">
                        {product.stock} {product.stock === 1 ? "item" : "items"} in stock
                      </p>
                      <div className="product-actions">
                        <button
                          className="button button-secondary"
                          disabled={updating || deletingIds.has(product.id)}
                          onClick={() => startEditingProduct(product)}
                          type="button"
                        >
                          Edit
                        </button>
                        <button
                          className="button delete-button"
                          disabled={deletingIds.has(product.id) || updating}
                          onClick={() => handleDeleteProduct(product.id)}
                          type="button"
                        >
                          {deletingIds.has(product.id) && (
                            <span className="spinner spinner-small" aria-hidden="true" />
                          )}
                          {deletingIds.has(product.id) ? "Deleting..." : "Delete"}
                        </button>
                      </div>
                    </>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

export default ProductList;
