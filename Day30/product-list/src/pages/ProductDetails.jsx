import { Link, useOutletContext, useParams } from "react-router-dom";

function ProductDetails() {
  const { id } = useParams();
  const { products } = useOutletContext();
  const product = products.find((item) => String(item.id) === id);

  if (!product) {
    return (
      <section className="page-section">
        <div className="empty-state">
          <div className="empty-state-icon" aria-hidden="true">?</div>
          <h1>Product not found</h1>
          <p>We couldn&apos;t find a product with that ID.</p>
          <Link className="button button-primary" to="/products">
            Back to Products
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className="page-section">
      <div className="page-heading">
        <div>
          <p className="eyebrow">Product details</p>
          <h1>{product.name}</h1>
          <p className="page-description">Product ID: {product.id}</p>
        </div>
      </div>

      <article className="details-card">
        <div className="details-icon" aria-hidden="true">
          {product.name.charAt(0).toUpperCase()}
        </div>
        <dl className="details-list">
          <div>
            <dt>Product Name</dt>
            <dd>{product.name}</dd>
          </div>
          <div>
            <dt>Price</dt>
            <dd>₹{Number(product.price).toLocaleString("en-IN")}</dd>
          </div>
          {product.stock != null && (
            <div>
              <dt>Stock</dt>
              <dd>{product.stock} units</dd>
            </div>
          )}
        </dl>
        <Link className="button button-secondary" to="/products">
          <span aria-hidden="true">←</span>
          Back to Products
        </Link>
      </article>
    </section>
  );
}

export default ProductDetails;