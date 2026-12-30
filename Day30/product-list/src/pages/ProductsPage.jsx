import { useEffect, useState } from "react";
import ConfirmDialog from "../components/ConfirmDialog";
import Modal from "../components/Modal";
import { getApiErrorMessage } from "../apiError";
import * as categoryService from "../services/categoryService";
import * as productService from "../services/productService";

const emptyProduct = {
  name: "",
  price: "",
  stock: "",
  categoryId: "",
};

function formatCurrency(value) {
  return `₹${Number(value).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function stockClass(stock) {
  if (stock < 10) {
    return "stock-low";
  }
  return stock <= 50 ? "stock-medium" : "stock-high";
}

function ProductsPage() {
  const [products, setProducts] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [refreshKey, setRefreshKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [categories, setCategories] = useState([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [categoriesError, setCategoriesError] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [form, setForm] = useState(emptyProduct);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [productToDelete, setProductToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [actionError, setActionError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  useEffect(() => {
    let active = true;

    productService
      .getProducts(page, pageSize)
      .then((result) => {
        if (!result || !Array.isArray(result.products)) {
          throw new Error("The products endpoint returned an unexpected response.");
        }
        if (active) {
          setProducts(result.products);
          setTotalCount(result.totalCount);
          setTotalPages(result.totalPages);
          setPage(result.page);
          setLoadError("");
        }
      })
      .catch((error) => {
        if (active) {
          setLoadError(getApiErrorMessage(error, "Failed to load products."));
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [page, pageSize, refreshKey]);

  useEffect(() => {
    let active = true;

    categoryService
      .getCategories()
      .then((result) => {
        if (!Array.isArray(result)) {
          throw new Error("The categories endpoint returned an unexpected response.");
        }
        if (active) {
          setCategories(result);
          setCategoriesError("");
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
  }, [refreshKey]);

  function refreshProducts(targetPage = page) {
    setLoading(true);
    setLoadError("");
    if (targetPage === page) {
      setRefreshKey((current) => current + 1);
    } else {
      setPage(targetPage);
    }
  }

  function openAddDialog() {
    setEditingProduct(null);
    setForm(emptyProduct);
    setFormError("");
    setActionError("");
    setSuccessMessage("");
    setDialogOpen(true);
  }

  function openEditDialog(product) {
    setEditingProduct(product);
    setForm({
      name: product.name,
      price: String(product.price),
      stock: String(product.stock),
      categoryId: String(product.categoryId),
    });
    setFormError("");
    setActionError("");
    setSuccessMessage("");
    setDialogOpen(true);
  }

  function closeProductDialog() {
    if (saving) {
      return;
    }
    setDialogOpen(false);
    setEditingProduct(null);
    setForm(emptyProduct);
    setFormError("");
  }

  async function handleProductSubmit(event) {
    event.preventDefault();
    const name = form.name.trim();
    const price = Number(form.price);
    const stock = Number(form.stock);
    const categoryId = Number(form.categoryId);

    if (!name) {
      setFormError("Product name is required.");
      return;
    }
    if (!Number.isFinite(price) || price <= 0) {
      setFormError("Price must be greater than zero.");
      return;
    }
    if (!Number.isInteger(stock) || stock < 0) {
      setFormError("Stock must be a whole number greater than or equal to zero.");
      return;
    }
    if (!Number.isInteger(categoryId) || categoryId <= 0) {
      setFormError("Select a valid category.");
      return;
    }

    try {
      setSaving(true);
      setFormError("");
      setActionError("");
      setSuccessMessage("");
      const request = { name, price, stock, categoryId };

      if (editingProduct) {
        await productService.updateProduct(editingProduct.id, request);
        setSuccessMessage("Product updated successfully.");
        setDialogOpen(false);
        refreshProducts();
      } else {
        await productService.createProduct(request);
        setSuccessMessage("Product added successfully.");
        setDialogOpen(false);
        const nextPage = Math.max(1, Math.ceil((totalCount + 1) / pageSize));
        refreshProducts(nextPage);
      }
      setEditingProduct(null);
      setForm(emptyProduct);
    } catch (error) {
      setFormError(getApiErrorMessage(error, "Failed to save product."));
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteProduct() {
    if (!productToDelete) {
      return;
    }

    try {
      setDeleting(true);
      setActionError("");
      setSuccessMessage("");
      await productService.deleteProduct(productToDelete.id);
      setProductToDelete(null);
      setSuccessMessage("Product deleted successfully.");
      const nextPage = products.length === 1 && page > 1 ? page - 1 : page;
      refreshProducts(nextPage);
    } catch (error) {
      setProductToDelete(null);
      setActionError(getApiErrorMessage(error, "Failed to delete product."));
    } finally {
      setDeleting(false);
    }
  }

  function changePageSize(event) {
    setPageSize(Number(event.target.value));
    setPage(1);
    setLoading(true);
  }

  function changePage(nextPage) {
    if (nextPage < 1 || nextPage > totalPages || nextPage === page) {
      return;
    }
    setPage(nextPage);
    setLoading(true);
  }

  return (
    <main className="page-main product-management">
      <header className="page-heading">
        <div>
          <p className="eyebrow">Inventory management</p>
          <h1>Products</h1>
          <p className="page-description">
            View and manage products, stock levels, and categories.
          </p>
        </div>
        <button className="button button-primary" onClick={openAddDialog} type="button">
          Add product
        </button>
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
      {successMessage && <p className="success-message" role="status">{successMessage}</p>}

      <section className="table-card" aria-labelledby="products-heading">
        <div className="table-toolbar">
          <div>
            <h2 id="products-heading">Product inventory</h2>
            {!loading && !loadError && (
              <p className="panel-description">
                {totalCount} {totalCount === 1 ? "product" : "products"} total
              </p>
            )}
          </div>
          <div className="table-toolbar-actions">
            <label className="page-size-control">
              <span>Rows per page</span>
              <select
                aria-label="Rows per page"
                onChange={changePageSize}
                value={pageSize}
              >
                {[10, 20, 50].map((size) => (
                  <option key={size} value={size}>{size}</option>
                ))}
              </select>
            </label>
            <button
              className="button button-secondary refresh-button"
              disabled={loading}
              onClick={() => refreshProducts()}
              type="button"
            >
              {loading ? "Loading..." : "Refresh"}
            </button>
          </div>
        </div>

        {loading ? (
          <div className="loading-state" role="status" aria-live="polite">
            <span className="spinner" aria-hidden="true" />
            <span>Loading products...</span>
          </div>
        ) : loadError ? (
          <div className="api-error-state" role="alert">
            <p>{loadError}</p>
            <button className="button button-secondary" onClick={() => refreshProducts()} type="button">
              Try again
            </button>
          </div>
        ) : products.length === 0 ? (
          <div className="empty-state products-empty-state">
            <div className="empty-state-icon" aria-hidden="true">+</div>
            <h2>No products found</h2>
            <p>Add your first product to start tracking inventory.</p>
            <button className="button button-primary" onClick={openAddDialog} type="button">
              Add product
            </button>
          </div>
        ) : (
          <>
            <div className="data-table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th scope="col">ID</th>
                    <th scope="col">Name</th>
                    <th scope="col">Price</th>
                    <th scope="col">Stock</th>
                    <th scope="col">Category</th>
                    <th scope="col">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((product) => (
                    <tr key={product.id}>
                      <td data-label="ID">{product.id}</td>
                      <td className="table-product-name" data-label="Name">{product.name}</td>
                      <td data-label="Price">{formatCurrency(product.price)}</td>
                      <td data-label="Stock">
                        <span className={`stock-badge ${stockClass(product.stock)}`}>
                          {product.stock}
                        </span>
                      </td>
                      <td data-label="Category">{product.categoryName}</td>
                      <td data-label="Actions">
                        <div className="row-actions">
                          <button
                            className="button button-secondary row-action-button"
                            onClick={() => openEditDialog(product)}
                            type="button"
                          >
                            Edit
                          </button>
                          <button
                            className="button button-danger row-action-button"
                            onClick={() => setProductToDelete(product)}
                            type="button"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="pagination">
              <span className="pagination-summary">
                Page {page} of {Math.max(totalPages, 1)}
              </span>
              <div className="pagination-actions">
                <button
                  aria-label="Previous page"
                  className="button button-secondary pagination-button"
                  disabled={loading || page <= 1}
                  onClick={() => changePage(page - 1)}
                  type="button"
                >
                  Previous
                </button>
                <button
                  aria-label="Next page"
                  className="button button-secondary pagination-button"
                  disabled={loading || page >= totalPages}
                  onClick={() => changePage(page + 1)}
                  type="button"
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </section>

      <Modal
        isOpen={dialogOpen}
        onClose={closeProductDialog}
        title={editingProduct ? "Edit product" : "Add product"}
      >
        <form className="modal-form" onSubmit={handleProductSubmit}>
          <div className="form-field">
            <label htmlFor="modal-product-name">Name</label>
            <input
              autoFocus
              id="modal-product-name"
              maxLength="100"
              onChange={(event) =>
                setForm((current) => ({ ...current, name: event.target.value }))
              }
              required
              value={form.name}
            />
          </div>
          <div className="form-field">
            <label htmlFor="modal-product-price">Price (₹)</label>
            <input
              id="modal-product-price"
              min="0.01"
              onChange={(event) =>
                setForm((current) => ({ ...current, price: event.target.value }))
              }
              required
              step="any"
              type="number"
              value={form.price}
            />
          </div>
          <div className="form-field">
            <label htmlFor="modal-product-stock">Stock</label>
            <input
              id="modal-product-stock"
              min="0"
              onChange={(event) =>
                setForm((current) => ({ ...current, stock: event.target.value }))
              }
              required
              step="1"
              type="number"
              value={form.stock}
            />
          </div>
          <div className="form-field">
            <label htmlFor="modal-product-category">Category</label>
            <select
              disabled={categoriesLoading || categories.length === 0}
              id="modal-product-category"
              onChange={(event) =>
                setForm((current) => ({ ...current, categoryId: event.target.value }))
              }
              required
              value={form.categoryId}
            >
              <option value="">
                {categoriesLoading ? "Loading categories..." : "Select a category"}
              </option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>{category.name}</option>
              ))}
            </select>
            {categoriesError && (
              <span className="field-error" role="alert">
                {categoriesError} Refresh the page to retry.
              </span>
            )}
            {!categoriesLoading && !categoriesError && categories.length === 0 && (
              <span className="field-hint">Create a category before adding products.</span>
            )}
          </div>

          {formError && <p className="form-error" role="alert">{formError}</p>}

          <div className="modal-actions">
            <button
              className="button button-secondary"
              disabled={saving}
              onClick={closeProductDialog}
              type="button"
            >
              Cancel
            </button>
            <button
              className="button button-primary"
              disabled={saving || categoriesLoading || categories.length === 0}
              type="submit"
            >
              {saving ? "Saving..." : "Save"}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isDeleting={deleting}
        isOpen={productToDelete !== null}
        message={
          productToDelete
            ? `Delete "${productToDelete.name}"? This will remove it from the active product list.`
            : ""
        }
        onCancel={() => {
          if (!deleting) {
            setProductToDelete(null);
          }
        }}
        onConfirm={handleDeleteProduct}
        title="Delete product"
      />
    </main>
  );
}

export default ProductsPage;
