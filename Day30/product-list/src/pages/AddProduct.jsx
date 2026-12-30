import { useState } from "react";
import { Link, useNavigate, useOutletContext } from "react-router-dom";

function AddProduct() {
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const { addProduct } = useOutletContext();

  function handleSubmit(e) {
    e.preventDefault();

    const trimmedName = name.trim();
    const numericPrice = Number(price);

    if (!trimmedName || !Number.isFinite(numericPrice) || numericPrice <= 0) {
      setError("Enter a product name and a price greater than zero.");
      return;
    }

    addProduct({ name: trimmedName, price: numericPrice });
    setName("");
    setPrice("");
    setError("");
    navigate("/products");
  }

  return (
    <section className="page-section">
      <div className="page-heading">
        <div>
          <p className="eyebrow">Inventory management</p>
          <h1>Add Product</h1>
          <p className="page-description">
            Enter the product details to add it to your list.
          </p>
        </div>
      </div>

      <div className="form-card">
        <form className="product-form" onSubmit={handleSubmit}>
          <div className="form-field">
            <label htmlFor="product-name">Product Name</label>
            <input
              autoComplete="off"
              id="product-name"
              name="name"
              onChange={(e) => {
                setName(e.target.value);
                setError("");
              }}
              placeholder="e.g. Wireless keyboard"
              required
              type="text"
              value={name}
            />
          </div>

          <div className="form-field">
            <label htmlFor="product-price">Product Price</label>
            <div className="price-input">
              <span aria-hidden="true">₹</span>
              <input
                id="product-price"
                min="0.01"
                name="price"
                onChange={(e) => {
                  setPrice(e.target.value);
                  setError("");
                }}
                placeholder="0.00"
                required
                step="any"
                type="number"
                value={price}
              />
            </div>
          </div>

          {error && <p className="form-error" role="alert">{error}</p>}

          <div className="form-actions">
            <button className="button button-primary" type="submit">
              Add Product
            </button>
            <Link className="cancel-link" to="/products">Cancel</Link>
          </div>
        </form>
      </div>
    </section>
  );
}

export default AddProduct;