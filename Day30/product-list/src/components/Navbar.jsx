import { Link, NavLink } from "react-router-dom";

function Navbar() {
  return (
    <header className="site-header">
      <nav className="navbar" aria-label="Main navigation">
        <Link className="brand" to="/dashboard">
          <span className="brand-mark" aria-hidden="true">I</span>
          <span>Inventory System</span>
        </Link>

        <div className="nav-links">
          <NavLink
            className={({ isActive }) => `nav-link${isActive ? " is-active" : ""}`}
            end
            to="/dashboard"
          >
            <span aria-hidden="true">◫</span>
            Dashboard
          </NavLink>
          <NavLink
            className={({ isActive }) => `nav-link${isActive ? " is-active" : ""}`}
            end
            to="/products"
          >
            <span aria-hidden="true">▦</span>
            Products
          </NavLink>
          <NavLink
            className={({ isActive }) => `nav-link${isActive ? " is-active" : ""}`}
            end
            to="/categories"
          >
            <span aria-hidden="true">◈</span>
            Categories
          </NavLink>
          <NavLink
            className={({ isActive }) => `nav-link${isActive ? " is-active" : ""}`}
            end
            to="/purchases"
          >
            <span aria-hidden="true">↓</span>
            Purchases
          </NavLink>
          <NavLink
            className={({ isActive }) => `nav-link${isActive ? " is-active" : ""}`}
            end
            to="/sales"
          >
            <span aria-hidden="true">↑</span>
            Sales
          </NavLink>
          <NavLink
            className={({ isActive }) => `nav-link${isActive ? " is-active" : ""}`}
            end
            to="/inventory"
          >
            <span aria-hidden="true">▤</span>
            Inventory
          </NavLink>
        </div>
        <p className="sidebar-caption">Inventory management</p>
      </nav>
    </header>
  );
}

export default Navbar;