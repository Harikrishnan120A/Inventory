import { useEffect, useState } from "react";
import ConfirmDialog from "../components/ConfirmDialog";
import Modal from "../components/Modal";
import { getApiErrorMessage } from "../apiError";
import * as categoryService from "../services/categoryService";

const emptyCategory = { name: "", description: "" };

function CategoriesPage() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [form, setForm] = useState(emptyCategory);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [categoryToDelete, setCategoryToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [actionError, setActionError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  useEffect(() => {
    let active = true;

    categoryService
      .getCategories()
      .then((result) => {
        if (!Array.isArray(result)) {
          throw new Error("The categories endpoint returned an unexpected response.");
        }
        if (active) {
          setCategories(result);
          setLoadError("");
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
  }, [refreshKey]);

  function refreshCategories() {
    setLoading(true);
    setLoadError("");
    setRefreshKey((current) => current + 1);
  }

  function openAddDialog() {
    setEditingCategory(null);
    setForm(emptyCategory);
    setFormError("");
    setActionError("");
    setSuccessMessage("");
    setDialogOpen(true);
  }

  function openEditDialog(category) {
    setEditingCategory(category);
    setForm({
      name: category.name,
      description: category.description ?? "",
    });
    setFormError("");
    setActionError("");
    setSuccessMessage("");
    setDialogOpen(true);
  }

  function closeDialog() {
    if (saving) {
      return;
    }
    setDialogOpen(false);
    setEditingCategory(null);
    setForm(emptyCategory);
    setFormError("");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const name = form.name.trim();
    if (!name) {
      setFormError("Category name is required.");
      return;
    }

    try {
      setSaving(true);
      setFormError("");
      setActionError("");
      setSuccessMessage("");
      const request = {
        name,
        description: form.description.trim() || null,
      };
      if (editingCategory) {
        await categoryService.updateCategory(editingCategory.id, request);
        setSuccessMessage("Category updated successfully.");
      } else {
        await categoryService.createCategory(request);
        setSuccessMessage("Category added successfully.");
      }
      setDialogOpen(false);
      setEditingCategory(null);
      setForm(emptyCategory);
      refreshCategories();
    } catch (error) {
      setFormError(getApiErrorMessage(error, "Failed to save category."));
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteCategory() {
    if (!categoryToDelete) {
      return;
    }

    try {
      setDeleting(true);
      setActionError("");
      setSuccessMessage("");
      await categoryService.deleteCategory(categoryToDelete.id);
      setSuccessMessage("Category deleted successfully.");
      setCategoryToDelete(null);
      refreshCategories();
    } catch (error) {
      setCategoryToDelete(null);
      setActionError(getApiErrorMessage(error, "Failed to delete category."));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <main className="page-main product-management">
      <header className="page-heading">
        <div>
          <p className="eyebrow">Inventory setup</p>
          <h1>Categories</h1>
          <p className="page-description">
            Manage product categories and their descriptions.
          </p>
        </div>
        <button className="button button-primary" onClick={openAddDialog} type="button">
          Add category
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
      {successMessage && <p className="success-message" role="status">{successMessage}</p>}

      <section className="table-card" aria-labelledby="categories-heading">
        <div className="table-toolbar">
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
            onClick={refreshCategories}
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
            <button className="button button-secondary" onClick={refreshCategories} type="button">
              Try again
            </button>
          </div>
        ) : categories.length === 0 ? (
          <div className="empty-state products-empty-state">
            <div className="empty-state-icon" aria-hidden="true">+</div>
            <h2>No categories yet</h2>
            <p>Add a category to organize your products.</p>
            <button className="button button-primary" onClick={openAddDialog} type="button">
              Add category
            </button>
          </div>
        ) : (
          <div className="data-table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">ID</th>
                  <th scope="col">Name</th>
                  <th scope="col">Description</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {categories.map((category) => (
                  <tr key={category.id}>
                    <td data-label="ID">{category.id}</td>
                    <td className="table-product-name" data-label="Name">{category.name}</td>
                    <td data-label="Description">{category.description || "—"}</td>
                    <td data-label="Actions">
                      <div className="row-actions">
                        <button
                          className="button button-secondary row-action-button"
                          onClick={() => openEditDialog(category)}
                          type="button"
                        >
                          Edit
                        </button>
                        <button
                          className="button button-danger row-action-button"
                          onClick={() => setCategoryToDelete(category)}
                          type="button"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Modal
        isOpen={dialogOpen}
        onClose={closeDialog}
        title={editingCategory ? "Edit category" : "Add category"}
      >
        <form className="modal-form" onSubmit={handleSubmit}>
          <div className="form-field">
            <label htmlFor="modal-category-name">Category name</label>
            <input
              autoFocus
              id="modal-category-name"
              maxLength="80"
              onChange={(event) =>
                setForm((current) => ({ ...current, name: event.target.value }))
              }
              required
              value={form.name}
            />
          </div>
          <div className="form-field">
            <label htmlFor="modal-category-description">Description</label>
            <textarea
              id="modal-category-description"
              maxLength="300"
              onChange={(event) =>
                setForm((current) => ({ ...current, description: event.target.value }))
              }
              rows="4"
              value={form.description}
            />
          </div>
          {formError && <p className="form-error" role="alert">{formError}</p>}
          <div className="modal-actions">
            <button
              className="button button-secondary"
              disabled={saving}
              onClick={closeDialog}
              type="button"
            >
              Cancel
            </button>
            <button className="button button-primary" disabled={saving} type="submit">
              {saving ? "Saving..." : "Save"}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isDeleting={deleting}
        isOpen={categoryToDelete !== null}
        message={
          categoryToDelete
            ? `Delete "${categoryToDelete.name}"? Categories assigned to products cannot be deleted.`
            : ""
        }
        onCancel={() => {
          if (!deleting) {
            setCategoryToDelete(null);
          }
        }}
        onConfirm={handleDeleteCategory}
        title="Delete category"
      />
    </main>
  );
}

export default CategoriesPage;
