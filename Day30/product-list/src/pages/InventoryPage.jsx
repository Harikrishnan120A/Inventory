import { useEffect, useState } from "react";
import { getApiErrorMessage } from "../apiError";
import * as inventoryService from "../services/inventoryService";
import * as productService from "../services/productService";

const LOW_STOCK_THRESHOLD = 10;
const PRODUCT_PAGE_SIZE = 100;

async function getAllProducts() {
  const firstPage = await productService.getProducts(1, PRODUCT_PAGE_SIZE);
  if (
    !firstPage ||
    !Array.isArray(firstPage.products) ||
    !Number.isInteger(firstPage.totalCount) ||
    !Number.isInteger(firstPage.totalPages) ||
    firstPage.totalCount < 0 ||
    firstPage.totalPages < 0
  ) {
    throw new Error("The products endpoint returned an unexpected response.");
  }

  const remainingPages = await Promise.all(
    Array.from({ length: Math.max(0, firstPage.totalPages - 1) }, (_, index) =>
      productService.getProducts(index + 2, PRODUCT_PAGE_SIZE),
    ),
  );
  const pages = [firstPage, ...remainingPages];

  if (
    pages.some((page) => !page || !Array.isArray(page.products)) ||
    pages.reduce((count, page) => count + page.products.length, 0) !== firstPage.totalCount
  ) {
    throw new Error("Product pagination changed while loading inventory. Please try again.");
  }

  return pages.flatMap((page) => page.products);
}

function InventoryPage() {
  const [inventory, setInventory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let active = true;

    Promise.all([inventoryService.getInventory(), getAllProducts()])
      .then(([inventoryItems, products]) => {
        if (!Array.isArray(inventoryItems)) {
          throw new Error("The inventory endpoint returned an unexpected response.");
        }

        const productsById = new Map(products.map((product) => [product.id, product]));
        const rows = inventoryItems.map((item) => {
          const product = productsById.get(item.productId);
          if (
            !Number.isInteger(item.productId) ||
            !Number.isInteger(item.currentStock) ||
            typeof item.productName !== "string" ||
            !product
          ) {
            throw new Error("The inventory endpoint returned an unexpected response.");
          }
          return {
            id: item.productId,
            name: item.productName,
            category: product.categoryName,
            stock: item.currentStock,
          };
        });

        if (active) {
          setInventory(rows);
          setLoadError("");
        }
      })
      .catch((error) => {
        if (active) {
          setLoadError(getApiErrorMessage(error, "Failed to load inventory."));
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
  }, [retryCount]);

  return (
    <main className="page-main inventory-page">
      <header className="page-heading">
        <div>
          <p className="eyebrow">Stock control</p>
          <h1>Inventory</h1>
          <p className="page-description">
            Current stock levels across all active products.
          </p>
        </div>
      </header>

      <section className="table-card" aria-labelledby="inventory-heading">
        <div className="table-toolbar">
          <div>
            <h2 id="inventory-heading">Current inventory</h2>
            {!loading && !loadError && (
              <p className="panel-description">
                {inventory.length} {inventory.length === 1 ? "product" : "products"} tracked
              </p>
            )}
          </div>
          <span className="inventory-threshold">Low stock: {LOW_STOCK_THRESHOLD} units or less</span>
        </div>

        {loading ? (
          <div className="loading-state" role="status" aria-live="polite">
            <span className="spinner" aria-hidden="true" />
            <span>Loading inventory...</span>
          </div>
        ) : loadError ? (
          <div className="api-error-state" role="alert">
            <p>{loadError}</p>
            <button
              className="button button-secondary"
              onClick={() => setRetryCount((count) => count + 1)}
              type="button"
            >
              Try again
            </button>
          </div>
        ) : inventory.length === 0 ? (
          <div className="dashboard-empty inventory-empty">
            No inventory records are available.
          </div>
        ) : (
          <div className="data-table-wrap">
            <table className="data-table inventory-table">
              <thead>
                <tr>
                  <th scope="col">Product Name</th>
                  <th scope="col">Category</th>
                  <th scope="col">Current Stock</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {inventory.map((product) => {
                  const lowStock = product.stock <= LOW_STOCK_THRESHOLD;
                  return (
                    <tr key={product.id}>
                      <td className="table-product-name" data-label="Product Name">{product.name}</td>
                      <td data-label="Category">{product.category}</td>
                      <td data-label="Current Stock">{product.stock} units</td>
                      <td data-label="Status">
                        <span className={`inventory-status ${lowStock ? "status-low" : "status-available"}`}>
                          <span aria-hidden="true" />
                          {lowStock ? "Low stock" : "Available"}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}

export default InventoryPage;
