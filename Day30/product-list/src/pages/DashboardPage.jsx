import { Suspense, lazy, useEffect, useState } from "react";
import { getApiErrorMessage } from "../apiError";
import * as inventoryService from "../services/inventoryService";
import * as productService from "../services/productService";
import * as purchaseService from "../services/purchaseService";
import * as salesService from "../services/salesService";

const LOW_STOCK_THRESHOLD = 10;
const DashboardChart = lazy(() => import("../components/DashboardChart"));

function localDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatCurrency(value) {
  return `₹${Number(value).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function DashboardPage() {
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let active = true;
    let requestInFlight = false;

    async function refreshDashboard() {
      if (requestInFlight) {
        return;
      }
      requestInFlight = true;
      if (active) {
        setRefreshing(true);
      }

      try {
        const [productPage, inventory, lowStock, sales, purchases] = await Promise.all([
          productService.getProducts(1, 1),
          inventoryService.getInventory(),
          inventoryService.getLowStock(LOW_STOCK_THRESHOLD),
          salesService.getSales(),
          purchaseService.getPurchases(),
        ]);

        if (
          !productPage ||
          !Array.isArray(productPage.products) ||
          !Number.isInteger(productPage.totalCount) ||
          productPage.totalCount < 0 ||
          !Array.isArray(inventory) ||
          !Array.isArray(lowStock) ||
          !Array.isArray(sales) ||
          !Array.isArray(purchases)
        ) {
          throw new Error("One or more dashboard endpoints returned an unexpected response.");
        }

        const today = localDateKey(new Date());
        const todaysSales = sales.reduce((total, sale) => {
          const saleDate = new Date(sale.saleDate);
          return !Number.isNaN(saleDate.getTime()) && localDateKey(saleDate) === today
            ? total + Number(sale.quantity) * Number(sale.unitPrice)
            : total;
        }, 0);
        const todaysPurchases = purchases.reduce((total, purchase) =>
          String(purchase.purchaseDate).slice(0, 10) === today
            ? total + Number(purchase.quantity) * Number(purchase.unitCost)
            : total,
        0);

        if (active) {
          setDashboard({
            totalProducts: productPage.totalCount,
            lowStock,
            lowStockCount: lowStock.length,
            todaysSales,
            todaysPurchases,
            topProducts: [...inventory]
              .sort((left, right) =>
                right.currentStock - left.currentStock ||
                left.productName.localeCompare(right.productName),
              )
              .slice(0, 5)
              .map((product) => ({
                name: product.productName,
                stock: product.currentStock,
              })),
          });
          setLoadError("");
        }
      } catch (error) {
        if (active) {
          setLoadError(getApiErrorMessage(error, "Failed to load dashboard data."));
        }
      } finally {
        requestInFlight = false;
        if (active) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    }

    refreshDashboard();
    const interval = window.setInterval(refreshDashboard, 30_000);

    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [retryCount]);

  return (
    <main className="page-main dashboard-page">
      <header className="page-heading dashboard-heading">
        <div>
          <p className="eyebrow">Overview</p>
          <h1>Dashboard</h1>
          <p className="page-description">
            A real-time snapshot of your products and stock movements.
          </p>
        </div>
        <span className="refresh-status" role="status" aria-live="polite">
          <span className={`refresh-dot${refreshing ? " is-refreshing" : ""}`} aria-hidden="true" />
          {refreshing ? "Updating data..." : "Auto-refreshes every 30 seconds"}
        </span>
      </header>

      {loadError && (
        <div className="api-alert dashboard-alert" role="alert">
          <span>{loadError}</span>
          {!dashboard && (
            <button
              className="button button-secondary"
              onClick={() => setRetryCount((count) => count + 1)}
              type="button"
            >
              Try again
            </button>
          )}
        </div>
      )}

      {loading && !dashboard ? (
        <div className="loading-state" role="status" aria-live="polite">
          <span className="spinner" aria-hidden="true" />
          <span>Loading dashboard...</span>
        </div>
      ) : dashboard ? (
        <>
          <section className="summary-grid" aria-label="Inventory summary">
            <article className="summary-card summary-card-blue">
              <div className="summary-card-top">
                <span className="summary-icon" aria-hidden="true">▦</span>
                <span className="summary-caption">Catalog</span>
              </div>
              <p className="summary-label">Total Products</p>
              <p className="summary-value">{dashboard.totalProducts.toLocaleString("en-IN")}</p>
              <p className="summary-footnote">Active products</p>
            </article>
            <article className="summary-card summary-card-red">
              <div className="summary-card-top">
                <span className="summary-icon" aria-hidden="true">!</span>
                <span className="summary-caption">Attention</span>
              </div>
              <p className="summary-label">Low Stock Count</p>
              <p className="summary-value">{dashboard.lowStockCount.toLocaleString("en-IN")}</p>
              <p className="summary-footnote">At or below {LOW_STOCK_THRESHOLD} units</p>
            </article>
            <article className="summary-card summary-card-green">
              <div className="summary-card-top">
                <span className="summary-icon" aria-hidden="true">↗</span>
                <span className="summary-caption">Revenue</span>
              </div>
              <p className="summary-label">Today&apos;s Sales</p>
              <p className="summary-value">{formatCurrency(dashboard.todaysSales)}</p>
              <p className="summary-footnote">Sales recorded today</p>
            </article>
            <article className="summary-card summary-card-purple">
              <div className="summary-card-top">
                <span className="summary-icon" aria-hidden="true">↓</span>
                <span className="summary-caption">Incoming</span>
              </div>
              <p className="summary-label">Today&apos;s Purchases</p>
              <p className="summary-value">{formatCurrency(dashboard.todaysPurchases)}</p>
              <p className="summary-footnote">Purchases recorded today</p>
            </article>
          </section>

          <section className="dashboard-grid">
            <article className="dashboard-panel chart-panel">
              <div className="panel-heading">
                <div>
                  <h2>Stock overview</h2>
                  <p className="panel-description">Top 5 products by current stock</p>
                </div>
              </div>
              {dashboard.topProducts.length === 0 ? (
                <div className="dashboard-empty">No inventory to display yet.</div>
              ) : (
                <Suspense fallback={<div className="chart-container chart-loading">Loading chart...</div>}>
                  <DashboardChart data={dashboard.topProducts} />
                </Suspense>
              )}
            </article>

            <article className="dashboard-panel low-stock-panel">
              <div className="panel-heading">
                <div>
                  <h2>Low stock alerts</h2>
                  <p className="panel-description">Products that need replenishment</p>
                </div>
                <span className="alert-count">{dashboard.lowStock.length}</span>
              </div>
              {dashboard.lowStock.length === 0 ? (
                <div className="dashboard-empty">All products are above the low-stock threshold.</div>
              ) : (
                <ul className="low-stock-list">
                  {dashboard.lowStock.map((product) => (
                    <li className="low-stock-item" key={product.productId}>
                      <span className="low-stock-name">{product.productName}</span>
                      <span className="low-stock-quantity">
                        {product.currentStock} {product.currentStock === 1 ? "unit" : "units"}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </article>
          </section>
        </>
      ) : null}
    </main>
  );
}

export default DashboardPage;
