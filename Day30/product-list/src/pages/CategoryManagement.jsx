import { useCallback, useEffect, useState } from "react";
import api from "../api";
import { getApiErrorMessage } from "../apiError";

const emptyForm = { name: "", description: "" };

async function requestCategories() {
  const response = await api.get("/Categories");
  if (!Array.isArray(response.data)) {
    throw new Error("The categories endpoint returned an unexpected response.");
  }
  return response.data;
}

function CategoryManagement() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [actionError, setActionError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const loadCategories = useCallback(async () => {
    setLoading(true);
    setLoadError("");

    try {
      setCategories(await requestCategories());
    } catch (error) {
      setLoadError(getApiErrorMessage(error, "Failed to load categories."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    requestCategories()
      .then((result) => {
        if (active) {
          setCategories(result);
        }
      })
      .catch((error) => {
        if (active) {
          setLoadError(getApiErrorMessage(error, "Failed to load categories."));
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

  function startEditing(category) {
    setEditingId(category.id);
    setForm({
      name: category.name,
      description: category.description ?? "",
    });
    setActionError("");
    setSuccessMessage("");
  }

  function cancelEditing() {
    setEditingId(null);
    setForm(emptyForm);
    setActionError("");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const name = form.name.trim();

    if (!name) {
      setActionError("Enter a category name.");
      return;
    }

    const request = {
      name,
      description: form.description.trim() || null,
    };

    try {
      setSaving(true);
      setActionError("");
      setSuccessMessage("");
      const response = editingId === null
        ? await api.post("/Categories", request)
        : await api.put(`/Categories/${editingId}`, request);

      if (!response.data || response.data.id == null) {
        throw new Error("The API saved the category but returned no category ID.");
      }

      const savedCategory = response.data;
      setCategories((current) => {
        const next = editingId === null
          ? [...current, savedCategory]
          : current.map((category) =>
              category.id === editingId ? savedCategory : category
            );
        return next.sort((left, right) => left.id - right.id);
      });
      setSuccessMessage(editingId === null ? "Category added." : "Category updated.");
      setForm(emptyForm);
      setEditingId(null);
    } catch (error) {
      setActionError(getApiErrorMessage(error, "Failed to save category."));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(category) {
    if (!window.confirm(`Delete the "${category.name}" category?`)) {
      return;
    }

    try {
      setDeletingId(category.id);
      setActionError("");
      setSuccessMessage("");
      await api.delete(`/Categories/${category.id}`);
      setCategories((current) => current.filter((item) => item.id !== category.id));
      if (editingId === category.id) {
        cancelEditing();
      }
      setSuccessMessage("Category deleted.");
    } catch (error) {
      setActionError(getApiErrorMessage(error, "Failed to delete category."));
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <main className="page-main product-management">
      <header className="page-heading">
        <div>
          <p className="eyebrow">Inventory setup</p>
          <h1>Categories</h1>
          <p className="page-description">
            Add, update, and organize the categories used by your products.
          </p>
        </div>
        <span className="api-status">.NET API</span>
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
      {successMessage && <p className="success-message" role="status">{successMessage}</p>}

      <div className="management-grid">
        <section className="form-card management-form-card" aria-labelledby="category-form-heading">
          <h2 id="category-form-heading">
            {editingId === null ? "Add a category" : "Update category"}
          </h2>
          <p className="panel-description">
            Category names must be unique. Categories assigned to products cannot be deleted.
          </p>

          <form className="product-form" onSubmit={handleSubmit}>
            <div className="form-field">
              <label htmlFor="category-name">Category Name</label>
              <input
                autoComplete="off"
                id="category-name"
                maxLength="80"
                onChange={(event) =>
                  setForm((current) => ({ ...current, name: event.target.value }))
                }
                placeholder="e.g. Office Supplies"
                required
                value={form.name}
              />
            </div>

            <div className="form-field">
              <label htmlFor="category-description">Description</label>
              <textarea
                id="category-description"
                maxLength="300"
                onChange={(event) =>
                  setForm((current) => ({ ...current, description: event.target.value }))
                }
                placeholder="What belongs in this category?"
                rows="4"
                value={form.description}
              />
            </div>

            <div className="edit-product-actions">
              <button className="button button-primary" disabled={saving} type="submit">
                {saving ? "Saving..." : editingId === null ? "Add category" : "Save changes"}
              </button>
              {editingId !== null && (
                <button
                  className="button button-secondary"
                  disabled={saving}
                  onClick={cancelEditing}
                  type="button"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </section>

        <section className="categories-section" aria-labelledby="categories-heading">
          <div className="section-heading">
            <div>
              <h2 id="categories-heading">Category list</h2>
              {!loading && !loadError && (
                <p className="panel-description">
                  {categories.length} {categories.length === 1 ? "category" : "categories"}
                </p>
              )}
            </div>
            <button
              className="button button-secondary refresh-button"
              disabled={loading}
              onClick={loadCategories}
              type="button"
            >
              {loading ? "Loading..." : "Refresh"}
            </button>
          </div>

          {loading ? (
            <div className="loading-state" role="status" aria-live="polite">
              <span className="spinner" aria-hidden="true" />
              <span>Loading categories...</span>
            </div>
          ) : loadError ? (
            <div className="api-error-state" role="alert">
              <p>{loadError}</p>
              <button className="button button-secondary" onClick={loadCategories} type="button">
                Try again
              </button>
            </div>
          ) : categories.length === 0 ? (
            <div className="empty-state products-empty-state">
              <div className="empty-state-icon" aria-hidden="true">+</div>
              <h2>No categories yet</h2>
              <p>Add a category before creating products.</p>
            </div>
          ) : (
            <div className="category-list">
              {categories.map((category) => (
                <article className="category-row" key={category.id}>
                  <div className="category-info">
                    <span className="category-id">Category {category.id}</span>
                    <h3>{category.name}</h3>
                    <p>{category.description || "No description provided."}</p>
                  </div>
                  <div className="category-actions">
                    <button
                      className="button button-secondary"
                      disabled={saving || deletingId !== null}
                      onClick={() => startEditing(category)}
                      type="button"
                    >
                      Edit
                    </button>
                    <button
                      className="button delete-button"
                      disabled={saving || deletingId !== null}
                      onClick={() => handleDelete(category)}
                      type="button"
                    >
                      {deletingId === category.id ? "Deleting..." : "Delete"}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

export default CategoryManagement;
