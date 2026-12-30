# Day 30 Docker deployment

The production Compose stack runs the React frontend behind Nginx, the .NET 8
API, and PostgreSQL. Nginx serves the frontend and forwards `/api` requests to
the API. PostgreSQL data is stored in the persistent `inventory_postgres_data`
volume.

The frontend build reads `product-list/.env.production` (`VITE_API_URL=/api`),
and Nginx proxies those same-origin requests to the API. The API loads
`api/appsettings.Production.json`; Compose supplies the database connection
using the `db` hostname and the externally configured `INVENTORY_DB_PASSWORD`.

## Start the application

Open PowerShell in this project directory. Compose needs a database password;
it is never stored in the source files. If you already have a password saved
for this project, load it into the current PowerShell session:

```powershell
$env:INVENTORY_DB_PASSWORD = [Environment]::GetEnvironmentVariable("INVENTORY_DB_PASSWORD", "User")
```

If this is a new setup, create and save a random password once:

```powershell
$bytes = New-Object byte[] 32
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
$rng.GetBytes($bytes)
$env:INVENTORY_DB_PASSWORD = [Convert]::ToBase64String($bytes)
[Environment]::SetEnvironmentVariable("INVENTORY_DB_PASSWORD", $env:INVENTORY_DB_PASSWORD, "User")
```

Start all three services with the required build-and-run command:

```powershell
docker compose up --build
```

Wait until the API and frontend report healthy, then open
`http://localhost:5173`. The API applies EF Core migrations at startup. Press
Ctrl+C to stop the services; the database volume remains in place. Do not use
`docker compose down -v`, because `-v` deletes the database volume. If port
5173 is already occupied, set `$env:FRONTEND_HTTP_PORT = "5174"` before
starting, then open `http://localhost:5174`.

## Day 30 end-to-end checklist

In the app, use **Products → Add product** and create **Test Laptop** with a
positive price, stock `0`, and any existing category. On the dashboard, confirm
it appears in the low-stock alerts before purchasing.

1. Use **Purchases → New purchase** to receive 100 units. Verify the updated
   stock is 100 in the success message and Inventory page.
2. Use **Sales → New sale** to sell 30 units. Verify the updated stock is 70.
3. Check the dashboard summary cards and low-stock alerts.
4. Try a sale of 71 units. The form should reject a quantity greater than the
   available stock; stock must remain 70.
5. Stop the stack with Ctrl+C, run `docker compose up --build` again, and
   confirm Test Laptop still has stock 70 and its purchase/sale history remains.

### Verified QA results

- [x] `docker compose up --build` builds and starts the API, frontend, and
  PostgreSQL services; all three reported healthy.
- [x] Test Laptop was created with zero stock, appeared in low-stock alerts,
  then reached 100 after purchase and 70 after sale.
- [x] Dashboard cards and low-stock alerts loaded from the API through Nginx.
- [x] A 71-unit sale returned HTTP 400 from the API; stock remained 70. The
  frontend also disabled submission and displayed an insufficient-stock alert.
- [x] After restarting all containers, Test Laptop remained at 70 and its
  purchase and sale records remained available.
- [x] Screenshots are saved in [`screenshots/`](./screenshots/):
  [dashboard](./screenshots/dashboard-summary-low-stock.png),
  [inventory](./screenshots/inventory-test-laptop-stock-70.png),
  [purchase history](./screenshots/purchase-history-test-laptop.png), and
  [sales history](./screenshots/sales-history.png).

For the server-side insufficient-stock check, send a sale request for more than
the available quantity to `http://localhost:5173/api/Sales`; the API should
return HTTP 400 and leave the stock unchanged. Use the product ID shown in
Products and a positive unit price and customer name.

## Day 21 inventory database

The inventory API is in `api/`. It now uses Entity Framework Core 8 with
PostgreSQL. `NotesApp/Backend` is a separate notes project, so its `AppDbContext`
and migrations are intentionally not reused.

### ERD

```mermaid
erDiagram
    CATEGORIES ||--o{ PRODUCTS : categorizes
    PRODUCTS ||--o{ PURCHASES : receives
    PRODUCTS ||--o{ SALES : sells
    PRODUCTS ||--o{ INVENTORY_RECORDS : tracks
    PURCHASES o|--o| INVENTORY_RECORDS : "optional purchase link"
    SALES o|--o| INVENTORY_RECORDS : "optional sale link"
```

`Categories.Id` is the primary key. `Products.CategoryId` is a required foreign
key, so one category can contain many products. Purchases, sales, and inventory
records each point back to a product. A purchase or sale has one matching
inventory record; adjustments and opening balances have neither transaction
link.

The five application tables are:

| Table | Important fields and rules |
| --- | --- |
| `Categories` | `Id` primary key; unique required `Name`; optional `Description` |
| `Products` | `Id`; `Name`; `Price numeric(12,2) > 0`; `Stock integer >= 0`; `CategoryId`; `IsActive`; `CreatedAt` |
| `Purchases` | `Id`; `ProductId`; positive `Quantity`; positive `UnitPrice`; optional supplier; purchase timestamp |
| `Sales` | `Id`; `ProductId`; positive `Quantity`; positive `UnitPrice`; optional customer; sale timestamp |
| `InventoryRecords` | `Id`; `ProductId`; optional unique `PurchaseId`/`SaleId`; movement type; signed quantity; resulting balance; timestamp |

EF configurations define the foreign keys, delete behavior, indexes, numeric
precision, and database checks. Purchase and sale requests lock the product
row in a transaction, update its stock, and write the transaction and inventory
record together. Sales that exceed available stock return HTTP 400. The
existing React product API shape remains available; changes to stock through
the product form are logged as adjustments. Product deletion is a soft delete
so the movement history remains intact.

### Day 24 sales API

`POST /api/sales` records a stock-out sale and returns the sale with its product
ID, name, price, and remaining stock. Requests require a positive `ProductId`,
`Quantity`, and `UnitPrice`, plus a non-empty `Customer`. `GET /api/sales`
returns the sale history with the same product details; `GET /api/sales/{id}`
remains available for the existing stock-movement response. An exact-stock sale
is allowed, while insufficient or zero stock returns HTTP 400. The controller
uses a PostgreSQL row lock and database transaction so concurrent sales cannot
oversell; the sale, stock change, and inventory record are committed together.
These endpoints are available in the existing development Swagger UI at
`/swagger`.

### Day 29 frontend dashboard and inventory

The React app has a persistent sidebar for Dashboard, Products, Categories,
Purchases, Sales, and Inventory. `/dashboard` (also the root landing page)
shows the paginated product total, low-stock count, today's sales and purchases,
low-stock alerts, and a top-five stock chart. It refreshes data every 30 seconds.
`/inventory` displays current stock from `GET /api/inventory`; categories are
matched from the paginated products endpoint. Stock at or below 10 units is
marked low and appears in dashboard alerts.

The `Day21InventorySchema` migration upgrades the existing schema in place. It
renames legacy purchase, sale, and inventory columns where needed, adds the new
fields and constraints, and does not drop existing tables or product/category
rows. Seed inserts skip IDs that already exist. Fresh databases receive five
sample categories and ten sample products; each seeded product also gets an
opening balance record. The SQL generated from the EF migration is checked in
at [`api/Database/schema.sql`](./api/Database/schema.sql).

### Database and API

The PostgreSQL service is reachable by the API at hostname `db` on the private
Compose network. The database is published only on localhost, by default at
port `5434`, so desktop tools can connect without exposing it to other
machines. The API applies EF migrations at startup and exposes product,
category, purchase, sale, inventory, and report endpoints under `/api`.

The PostgreSQL container stores its files in `inventory_postgres_data`.
Stopping or rebuilding containers does not delete this volume. Do not run
`docker compose down -v`; the `-v` option deletes the database volume. The
migration has been applied to the existing Compose database in this workspace.

### Verify in pgAdmin

Register a server in pgAdmin with:

- **Host:** `localhost`
- **Port:** `5434` (or the value of `POSTGRES_HOST_PORT`)
- **Maintenance database:** `InventoryDB`
- **Username:** `postgres`
- **Password:** the value stored in `INVENTORY_DB_PASSWORD`

Open **Query Tool** on `InventoryDB` and run:

```sql
SELECT COUNT(*) AS category_count FROM "Categories";
SELECT COUNT(*) AS product_count FROM "Products";
SELECT COUNT(*) AS opening_record_count
FROM "InventoryRecords"
WHERE "MovementType" = 'Adjustment';

SELECT p."Id", p."Name", p."Stock", c."Name" AS "Category"
FROM "Products" p
JOIN "Categories" c ON c."Id" = p."CategoryId"
ORDER BY p."Id";
```

On the freshly seeded database, the first two counts are `5` and `10`.
Existing products and categories are preserved when the migration upgrades a
database that already has data, so any old row with a colliding seed ID remains
unchanged.
