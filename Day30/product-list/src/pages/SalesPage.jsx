import { useEffect, useState } from "react";
import Modal from "../components/Modal";
import { getApiErrorMessage } from "../apiError";
import * as productService from "../services/productService";
import * as salesService from "../services/salesService";

function getAllProducts() {
  return productService.getProducts(1, 100).then(async (firstPage) => {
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
  });
}

function getEmptyForm() {
  return {
    productId: "",
    quantity: "",
    unitPrice: "",
    customer: "",
  };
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

function getSaleErrorMessage(error) {
  const detail = error.response?.data?.detail;
  if (
    error.response?.status === 400 &&
    typeof detail === "string" &&
    /not enough stock|insufficient stock/i.test(detail)
  ) {
    return "Insufficient stock. The available quantity may have changed. Reduce the quantity and try again.";
  }
  return getApiErrorMessage(error, "Failed to record sale.");
}

function SalesPage() {
  const [products, setProducts] = useState([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [productsError, setProductsError] = useState("");
  const [sales, setSales] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState(getEmptyForm);
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const selectedProduct = products.find(
    (product) => product.id === Number(form.productId),
  );
  const quantity = Number(form.quantity);
  const quantityIsValid = Number.isInteger(quantity) && quantity > 0;
  const quantityExceedsStock = Boolean(
    selectedProduct && quantityIsValid && quantity > selectedProduct.stock,
  );
  const unitPrice = Number(form.unitPrice);
  const unitPriceIsValid = Number.isFinite(unitPrice) && unitPrice > 0;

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

    salesService
      .getSales()
      .then((result) => {
        if (!Array.isArray(result)) {
          throw new Error("The sales endpoint returned an unexpected response.");
        }
        if (active) {
          setSales(result);
          setLoadError("");
        }
      })
      .catch((error) => {
        if (active) {
          setLoadError(getApiErrorMessage(error, "Failed to load sales."));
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

  async function reloadSales() {
    setLoading(true);
    setLoadError("");
    try {
      const result = await salesService.getSales();
      if (!Array.isArray(result)) {
        throw new Error("The sales endpoint returned an unexpected response.");
      }
      setSales(result);
    } catch (error) {
      setLoadError(getApiErrorMessage(error, "Failed to load sales."));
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

  function updateFormField(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function handleProductChange(event) {
    const productId = event.target.value;
    const product = products.find((item) => item.id === Number(productId));
    setForm((current) => ({
      ...current,
      productId,
      unitPrice: product ? String(product.price) : "",
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (!selectedProduct) {
      setFormError("Select a product.");
      return;
    }
    if (!quantityIsValid) {
      setFormError("Quantity must be a whole number greater than zero.");
      return;
    }
    if (quantityExceedsStock) {
      setFormError("Quantity cannot exceed the available stock.");
      return;
    }
    if (!unitPriceIsValid) {
      setFormError("Unit price must be greater than zero.");
      return;
    }
    if (!form.customer.trim()) {
      setFormError("Customer is required.");
      return;
    }

    try {
      setSubmitting(true);
      setFormError("");
      setActionError("");
      setSuccessMessage("");

      await salesService.createSale({
        productId: selectedProduct.id,
        quantity,
        unitPrice,
        customer: form.customer.trim(),
      });

      setDialogOpen(false);
      setForm(getEmptyForm());
      setSuccessMessage("Sale recorded successfully.");
      setLoading(true);
      setLoadError("");

      const [salesResult, productResult] = await Promise.allSettled([
        salesService.getSales(),
        productService.getProduct(selectedProduct.id),
      ]);

      if (salesResult.status === "fulfilled" && Array.isArray(salesResult.value)) {
        setSales(salesResult.value);
      } else {
        const error = salesResult.status === "rejected"
          ? salesResult.reason
          : new Error("The sales endpoint returned an unexpected response.");
        setLoadError(getApiErrorMessage(error, "Sale saved, but the list could not be refreshed."));
      }

      if (
        productResult.status === "fulfilled" &&
        Number.isInteger(productResult.value?.stock) &&
        productResult.value.id === selectedProduct.id
      ) {
        const updatedProduct = productResult.value;
        setProducts((current) =>
          current.map((product) =>
            product.id === updatedProduct.id ? updatedProduct : product,
          ),
        );
        setSuccessMessage(
          `Sale recorded. ${updatedProduct.name} stock is now ${updatedProduct.stock}.`,
        );
      } else {
        const error = productResult.status === "rejected"
          ? productResult.reason
          : new Error("The product endpoint returned an unexpected response.");
        setActionError(
          `Sale saved, but updated stock could not be refreshed: ${
            getApiErrorMessage(error, "Failed to load the product.")
          }`,
        );
      }
      setLoading(false);
    } catch (error) {
      setFormError(getSaleErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  }

  const submitDisabled =
    submitting ||
    productsLoading ||
    !selectedProduct ||
    quantityExceedsStock;

  return (
    <main className="page-main product-management">
      <header className="page-heading">
        <div>
          <p className="eyebrow">Stock movements</p>
          <h1>Sales</h1>
          <p className="page-description">
            Record outgoing stock and review sales history.
          </p>
        </div>
        <button className="button button-primary" onClick={openDialog} type="button">
          New sale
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
        <div className="success-toast" role="status" aria-live="polite">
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

      <section className="table-card" aria-labelledby="sales-heading">
        <div className="table-toolbar">
          <div>
            <h2 id="sales-heading">Sales history</h2>
            {!loading && !loadError && (
              <p className="panel-description">
                {sales.length} {sales.length === 1 ? "sale" : "sales"} recorded
              </p>
            )}
          </div>
          <button
            className="button button-secondary refresh-button"
            disabled={loading}
            onClick={reloadSales}
            type="button"
          >
            {loading ? "Loading..." : "Refresh"}
          </button>
        </div>

        {loading ? (
          <div className="loading-state" role="status" aria-live="polite">
            <span className="spinner" aria-hidden="true" />
            <span>Loading sales history...</span>
          </div>
        ) : loadError ? (
          <div className="api-error-state" role="alert">
            <p>{loadError}</p>
            <button className="button button-secondary" onClick={reloadSales} type="button">
              Try again
            </button>
          </div>
        ) : sales.length === 0 ? (
          <div className="empty-state products-empty-state">
            <div className="empty-state-icon" aria-hidden="true">−</div>
            <h2>No sales yet</h2>
            <p>Record a sale to see it here.</p>
            <button className="button button-primary" onClick={openDialog} type="button">
              New sale
            </button>
          </div>
        ) : (
          <div className="data-table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  <th scope="col">Product</th>
                  <th scope="col">Quantity</th>
                  <th scope="col">Unit price</th>
                  <th scope="col">Customer</th>
                </tr>
              </thead>
              <tbody>
                {sales.map((sale) => (
                  <tr key={sale.id}>
                    <td data-label="Date">{formatDate(sale.saleDate)}</td>
                    <td className="table-product-name" data-label="Product">
                      {sale.product?.name || "—"}
                    </td>
                    <td data-label="Quantity">{sale.quantity}</td>
                    <td data-label="Unit price">{formatCurrency(sale.unitPrice)}</td>
                    <td data-label="Customer">{sale.customer || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Modal isOpen={dialogOpen} onClose={closeDialog} title="New sale">
        <form className="modal-form sales-form" onSubmit={handleSubmit}>
          <div className="form-field">
            <label htmlFor="sale-product">Product</label>
            <select
              autoFocus
              disabled={productsLoading || products.length === 0 || submitting}
              id="sale-product"
              onChange={handleProductChange}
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
              <span className="field-hint">Create a product before recording a sale.</span>
            )}
          </div>

          <div className="form-field">
            <label htmlFor="sale-quantity">Quantity</label>
            <input
              disabled={submitting}
              id="sale-quantity"
              min="1"
              onChange={(event) => updateFormField("quantity", event.target.value)}
              required
              step="1"
              type="number"
              value={form.quantity}
            />
            <span
              className={`sale-stock-note${quantityExceedsStock ? " sale-stock-note-error" : ""}`}
              role={quantityExceedsStock ? "alert" : "status"}
            >
              {selectedProduct
                ? `Available stock: ${selectedProduct.stock}`
                : "Select a product to see available stock."}
              {quantityExceedsStock && " — quantity exceeds available stock."}
            </span>
          </div>

          <div className="form-field">
            <label htmlFor="sale-unit-price">Unit price (₹)</label>
            <input
              disabled={submitting}
              id="sale-unit-price"
              min="0.01"
              onChange={(event) => updateFormField("unitPrice", event.target.value)}
              required
              step="any"
              type="number"
              value={form.unitPrice}
            />
          </div>

          <div className="form-field sales-customer-field">
            <label htmlFor="sale-customer">Customer</label>
            <input
              autoComplete="name"
              disabled={submitting}
              id="sale-customer"
              maxLength="120"
              onChange={(event) => updateFormField("customer", event.target.value)}
              required
              value={form.customer}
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
            <button className="button button-primary" disabled={submitDisabled} type="submit">
              {submitting ? "Recording..." : "Record sale"}
            </button>
          </div>
        </form>
      </Modal>
    </main>
  );
}

export default SalesPage;
