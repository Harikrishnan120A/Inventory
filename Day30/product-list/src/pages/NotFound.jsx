import { Link } from "react-router-dom";

function NotFound() {
  return (
    <div>
      <h1>404 - Page Not Found</h1>

      <Link to="/products">
        Go to Products
      </Link>
    </div>
  );
}

export default NotFound;