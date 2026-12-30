import { useState } from "react";
import { Outlet } from "react-router-dom";
import Navbar from "../components/Navbar";

const initialProducts = [
  { id: 1, name: "Laptop", price: 50000 },
  { id: 2, name: "Mobile", price: 20000 },
  { id: 3, name: "Headphones", price: 1500 },
];

function Layout() {
  const [products, setProducts] = useState(initialProducts);

  function addProduct(product) {
    setProducts((currentProducts) => [
      ...currentProducts,
      { ...product, id: Date.now() },
    ]);
  }

  return (
    <div className="app-shell">
      <Navbar />
      <main className="page-main">
        <Outlet context={{ products, addProduct }} />
      </main>
    </div>
  );
}

export default Layout;