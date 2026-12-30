import { useEffect, useState } from "react";
import Modal from "../components/Modal";
import { getApiErrorMessage } from "../apiError";
import * as productService from "../services/productService";
import * as purchaseService from "../services/purchaseService";

function getLocalDate() {
  const date = new Date();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function getEmptyForm() {
  return {
    productId: "",
    quantity: "",
    unitCost: "",
    supplier: "",
    purchaseDate: getLocalDate(),
  };
}

async function getAllProducts() {
  const firstPage = await productService.getProducts(1, 100);
  if (Array.isArray(firstPage)) {
    return firstPage;
  }
  if (
    !firstPage ||
    !Array.isArray(firstPage.products) ||
    !Number.isInteger(firstPage.totalPages) ||
    firstPage.totalPages < 0
  ) {
    throw new Error("The products endpoint returned an unexpected response.");
  }

  const remainingPages = await Promise.all(
    Array.from({ length: Math.max(0, firstPage.totalPages - 1) }, (_, index) =>
      productService.getProducts(index + 2, 100),
    ),
  );
  const pages = [firstPage, ...remainingPages];
  if (pages.some((page) => !page || !Array.isArray(page.products))) {
    throw new Error("The products endpoint returned an unexpected response.");
  }
  return pages.flatMap((page) => page.products);
}

function formatCurrency(value) {
  return `₹${Number(value).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDate(value) {
  const dateOnly = String(value).slice(0, 10);
  const date = new Date(`${dateOnly}T00:00:00`);
  return Number.isNaN(date.getTime()) ? dateOnly : date.toLocaleDateString("en-IN");
}

function PurchaseManagement() {
  const [products, setProducts] = useState([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [productsError, setProductsError] = useState("");
  const [purchases, setPurchases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState(getEmptyForm);
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  useEffect(() => {
    let active = true;

    getAllProducts()
      .then((result) => {
        if (active) {
          setProducts(result);
          setProductsError("");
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

    purchaseService
      .getPurchases()
      .then((result) => {
        if (!Array.isArray(result)) {
          throw new Error("The purchases endpoint returned an unexpected response.");
        }
        if (active) {
          setPurchases(result);
          setLoadError("");
        }
      })
      .catch((error) => {
        if (active) {
          setLoadError(getApiErrorMessage(error, "Failed to load purchases."));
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
  }, []);

  useEffect(() => {
    if (!successMessage) {
      return undefined;
    }
    const timeout = window.setTimeout(() => setSuccessMessage(""), 5000);
    return () => window.clearTimeout(timeout);
  }, [successMessage]);

  async function reloadPurchases() {
    setLoading(true);
    setLoadError("");
    try {
      const result = await purchaseService.getPurchases();
      if (!Array.isArray(result)) {
        throw new Error("The purchases endpoint returned an unexpected response.");
      }
      setPurchases(result);
    } catch (error) {
      setLoadError(getApiErrorMessage(error, "Failed to load purchases."));
    } finally {
      setLoading(false);
    }
  }

  async function reloadProducts() {
    setProductsLoading(true);
    setProductsError("");
    try {
      setProducts(await getAllProducts());
    } catch (error) {
      setProductsError(getApiErrorMessage(error, "Failed to load products."));
    } finally {
      setProductsLoading(false);
    }
  }

  function openDialog() {
    setForm(getEmptyForm());
    setFormError("");
    setActionError("");
    setSuccessMessage("");
    setDialogOpen(true);
  }

  function closeDialog() {
    if (submitting) {
      return;
    }
    setDialogOpen(false);
    setForm(getEmptyForm());
    setFormError("");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const productId = Number(form.productId);
    const quantity = Number(form.quantity);
    const unitCost = Number(form.unitCost);
    const supplier = form.supplier.trim();

    if (!Number.isInteger(productId) || productId <= 0) {
      setFormError("Select a product.");
      return;
    }
    if (!Number.isInteger(quantity) || quantity <= 0) {
      setFormError("Quantity must be a whole number greater than zero.");
      return;
    }
    if (!Number.isFinite(unitCost) || unitCost <= 0) {
      setFormError("Unit cost must be greater than zero.");
      return;
    }
    if (!supplier) {
      setFormError("Supplier is required.");
      return;
    }
    if (!form.purchaseDate) {
      setFormError("Purchase date is required.");
      return;
    }

    try {
      setSubmitting(true);
      setFormError("");
      setActionError("");
      setSuccessMessage("");
      await purchaseService.createPurchase({
        productId,
        quantity,
        unitCost,
        supplier,
        purchaseDate: form.purchaseDate,
      });

      setDialogOpen(false);
      setForm(getEmptyForm());
      setSuccessMessage("Purchase recorded successfully.");
      setLoading(true);
      setLoadError("");

      const [purchasesResult, productResult] = await Promise.allSettled([
        purchaseService.getPurchases(),
        productService.getProduct(productId),
      ]);

      if (purchasesResult.status === "fulfilled" && Array.isArray(purchasesResult.value)) {
        setPurchases(purchasesResult.value);
      } else {
        const error = purchasesResult.status === "rejected"
          ? purchasesResult.reason
          : new Error("The purchases endpoint returned an unexpected response.");
        setLoadError(getApiErrorMessage(error, "Purchase saved, but the list could not be refreshed."));
      }

      if (
        productResult.status === "fulfilled" &&
        Number.isInteger(productResult.value?.stock) &&
        productResult.value.id === productId
      ) {
        const updatedProduct = productResult.value;
        setProducts((current) =>
          current.map((product) => product.id === productId ? updatedProduct : product),
        );
        setSuccessMessage(
          `Purchase recorded. ${updatedProduct.name} stock is now ${updatedProduct.stock}.`,
        );
      } else {
        const error = productResult.status === "rejected"
          ? productResult.reason
          : new Error("The product endpoint returned an unexpected response.");
        setActionError(
          `Purchase saved, but updated stock could not be refreshed: ${
            getApiErrorMessage(error, "Failed to load the product.")
          }`,
        );
      }
      setLoading(false);
    } catch (error) {
      setFormError(getApiErrorMessage(error, "Failed to record purchase."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="page-main product-management">
      <header className="page-heading">
        <div>
          <p className="eyebrow">Stock movements</p>
          <h1>Purchases</h1>
          <p className="page-description">
            Record incoming stock and review purchase history.
          </p>
        </div>
        <button className="button button-primary" onClick={openDialog} type="button">
          New purchase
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
      {successMessage && (
        <div className="purchase-toast" role="status" aria-live="polite">
          <span>{successMessage}</span>
          <button
            aria-label="Dismiss success notification"
            className="alert-dismiss"
            onClick={() => setSuccessMessage("")}
            type="button"
          >
            ×
          </button>
        </div>
      )}

      <section className="table-card" aria-labelledby="purchases-heading">
        <div className="table-toolbar">
          <div>
            <h2 id="purchases-heading">Purchase history</h2>
            {!loading && !loadError && (
              <p className="panel-description">
                {purchases.length} {purchases.length === 1 ? "purchase" : "purchases"} recorded
              </p>
            )}
          </div>
          <button
            className="button button-secondary refresh-button"
            disabled={loading}
            onClick={reloadPurchases}
            type="button"
          >
            {loading ? "Loading..." : "Refresh"}
          </button>
        </div>

        {loading ? (
          <div className="loading-state" role="status" aria-live="polite">
            <span className="spinner" aria-hidden="true" />
            <span>Loading purchase history...</span>
          </div>
        ) : loadError ? (
          <div className="api-error-state" role="alert">
            <p>{loadError}</p>
            <button className="button button-secondary" onClick={reloadPurchases} type="button">
              Try again
            </button>
          </div>
        ) : purchases.length === 0 ? (
          <div className="empty-state products-empty-state">
            <div className="empty-state-icon" aria-hidden="true">+</div>
            <h2>No purchases yet</h2>
            <p>Record an incoming purchase to see it here.</p>
            <button className="button button-primary" onClick={openDialog} type="button">
              New purchase
            </button>
          </div>
        ) : (
          <div className="purchase-table-wrap">
            <table className="purchase-table">
              <thead>
                <tr>
                  <th scope="col">Purchase date</th>
                  <th scope="col">Product name</th>
                  <th scope="col">Quantity</th>
                  <th scope="col">Unit cost</th>
                  <th scope="col">Supplier</th>
                  <th scope="col">Total cost</th>
                </tr>
              </thead>
              <tbody>
                {purchases.map((purchase) => (
                  <tr key={purchase.id}>
                    <td data-label="Purchase date">{formatDate(purchase.purchaseDate)}</td>
                    <td data-label="Product name">{purchase.productName}</td>
                    <td data-label="Quantity">{purchase.quantity}</td>
                    <td data-label="Unit cost">{formatCurrency(purchase.unitCost)}</td>
                    <td data-label="Supplier">{purchase.supplier || "—"}</td>
                    <td data-label="Total cost">
                      {formatCurrency(purchase.quantity * purchase.unitCost)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Modal isOpen={dialogOpen} onClose={closeDialog} title="New purchase">
        <form className="modal-form purchase-form" onSubmit={handleSubmit}>
          <div className="form-field">
            <label htmlFor="purchase-product">Product</label>
            <select
              autoFocus
              disabled={productsLoading || products.length === 0 || submitting}
              id="purchase-product"
              onChange={(event) =>
                setForm((current) => ({ ...current, productId: event.target.value }))
              }
              required
              value={form.productId}
            >
              <option value="">
                {productsLoading ? "Loading products..." : "Select a product"}
              </option>
              {products.map((product) => (
                <option key={product.id} value={product.id}>
                  {product.name} — {product.stock} in stock
                </option>
              ))}
            </select>
            {productsError && (
              <span className="field-error" role="alert">
                {productsError}{" "}
                <button
                  className="retry-inline"
                  disabled={productsLoading}
                  onClick={reloadProducts}
                  type="button"
                >
                  Retry
                </button>
              </span>
            )}
            {!productsLoading && !productsError && products.length === 0 && (
              <span className="field-hint">Create a product before recording a purchase.</span>
            )}
          </div>
          <div className="form-field">
            <label htmlFor="purchase-quantity">Quantity</label>
            <input
              disabled={submitting}
              id="purchase-quantity"
              min="1"
              onChange={(event) =>
                setForm((current) => ({ ...current, quantity: event.target.value }))
              }
              required
              step="1"
              type="number"
              value={form.quantity}
            />
          </div>
          <div className="form-field">
            <label htmlFor="purchase-unit-cost">Unit cost (₹)</label>
            <input
              disabled={submitting}
              id="purchase-unit-cost"
              min="0.01"
              onChange={(event) =>
                setForm((current) => ({ ...current, unitCost: event.target.value }))
              }
              required
              step="any"
              type="number"
              value={form.unitCost}
            />
          </div>
          <div className="form-field">
            <label htmlFor="purchase-supplier">Supplier</label>
            <input
              autoComplete="organization"
              disabled={submitting}
              id="purchase-supplier"
              maxLength="120"
              onChange={(event) =>
                setForm((current) => ({ ...current, supplier: event.target.value }))
              }
              required
              value={form.supplier}
            />
          </div>
          <div className="form-field">
            <label htmlFor="purchase-date">Purchase date</label>
            <input
              disabled={submitting}
              id="purchase-date"
              onChange={(event) =>
                setForm((current) => ({ ...current, purchaseDate: event.target.value }))
              }
              required
              type="date"
              value={form.purchaseDate}
            />
          </div>
          {formError && <p className="form-error" role="alert">{formError}</p>}
          <div className="modal-actions">
            <button
              className="button button-secondary"
              disabled={submitting}
              onClick={closeDialog}
              type="button"
            >
              Cancel
            </button>
            <button
              className="button button-primary"
              disabled={submitting || productsLoading || products.length === 0}
              type="submit"
            >
              {submitting ? "Recording..." : "Record purchase"}
            </button>
          </div>
        </form>
      </Modal>
    </main>
  );
}

export default PurchaseManagement;
