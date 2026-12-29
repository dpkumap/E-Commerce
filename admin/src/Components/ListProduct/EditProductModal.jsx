/* eslint-disable react/prop-types */
import { useState } from 'react';
import { updateProduct, uploadProductImage } from '../../lib/api';
import { parseTagsInput, validateProductImageFile } from '../../lib/format';

const EditProductModal = ({ product, onClose, onSaved }) => {
  const [form, setForm] = useState({
    name: product.name ?? '',
    category: product.category ?? 'women',
    old_price: String(product.old_price ?? 0),
    new_price: String(product.new_price ?? 0),
    stock: String(product.stock ?? 0),
    available: product.available !== false,
    description: product.description ?? '',
    tags: Array.isArray(product.tags) ? product.tags.join(', ') : '',
  });
  const [imageFile, setImageFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(product.image ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const validationErr = validateProductImageFile(file);
    if (validationErr) {
      setError(validationErr);
      e.target.value = '';
      return;
    }
    setError('');
    setImageFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const oldPrice = Number(form.old_price);
    const newPrice = Number(form.new_price);
    const stock = Number(form.stock);

    if (!Number.isFinite(oldPrice) || oldPrice < 0) {
      setError('MRP (old price) must be a non-negative number.');
      return;
    }
    if (!Number.isFinite(newPrice) || newPrice < 0) {
      setError('Offer price (new price) must be a non-negative number.');
      return;
    }
    if (!Number.isInteger(stock) || stock < 0) {
      setError('Stock must be a non-negative whole number.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        category: form.category,
        old_price: oldPrice,
        new_price: newPrice,
        stock,
        available: Boolean(form.available),
        description: form.description.trim(),
        tags: parseTagsInput(form.tags),
      };

      if (imageFile) {
        payload.image = await uploadProductImage(imageFile);
      }

      const updated = await updateProduct(product.id, payload);
      onSaved(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update product.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-card">
        <div className="modal-header">
          <h2>Edit Product #{product.id}</h2>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onClose}
            disabled={saving}
          >
            Close
          </button>
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        <form className="modal-form" onSubmit={handleSubmit}>
          <div className="addproduct-itemfield">
            <label htmlFor="edit-name">Product Title *</label>
            <input
              id="edit-name"
              name="name"
              type="text"
              required
              minLength={2}
              maxLength={160}
              value={form.name}
              onChange={handleChange}
            />
          </div>

          <div className="addproduct-grid-3">
            <div className="addproduct-itemfield">
              <label htmlFor="edit-old-price">MRP (₹) *</label>
              <input
                id="edit-old-price"
                name="old_price"
                type="number"
                min="0"
                step="1"
                required
                value={form.old_price}
                onChange={handleChange}
              />
            </div>

            <div className="addproduct-itemfield">
              <label htmlFor="edit-new-price">Offer Price (₹) *</label>
              <input
                id="edit-new-price"
                name="new_price"
                type="number"
                min="0"
                step="1"
                required
                value={form.new_price}
                onChange={handleChange}
              />
            </div>

            <div className="addproduct-itemfield">
              <label htmlFor="edit-stock">Stock *</label>
              <input
                id="edit-stock"
                name="stock"
                type="number"
                min="0"
                step="1"
                required
                value={form.stock}
                onChange={handleChange}
              />
            </div>
          </div>

          <div className="addproduct-grid-2">
            <div className="addproduct-itemfield">
              <label htmlFor="edit-category">Category *</label>
              <select
                id="edit-category"
                name="category"
                value={form.category}
                onChange={handleChange}
                className="add-product-selector"
              >
                <option value="women">Women</option>
                <option value="men">Men</option>
                <option value="kid">Kid</option>
              </select>
            </div>

            <div className="addproduct-itemfield">
              <label htmlFor="edit-tags">Tags (comma-separated)</label>
              <input
                id="edit-tags"
                name="tags"
                type="text"
                value={form.tags}
                onChange={handleChange}
              />
            </div>
          </div>

          <div className="addproduct-itemfield">
            <label htmlFor="edit-description">Description</label>
            <textarea
              id="edit-description"
              name="description"
              maxLength={2000}
              value={form.description}
              onChange={handleChange}
            />
          </div>

          <label className="addproduct-checkbox">
            <input
              type="checkbox"
              name="available"
              checked={form.available}
              onChange={handleChange}
            />
            Available for sale
          </label>

          <div className="addproduct-itemfield">
            <span>Image (optional replacement)</span>
            <label htmlFor="edit-file-input" className="addproduct-upload-box">
              <img
                src={previewUrl}
                alt={form.name}
                className="addproduct-thumnail-img"
              />
              <span className="addproduct-upload-hint">
                {imageFile
                  ? `New image: ${imageFile.name}`
                  : 'Click to replace image (JPEG, PNG, WebP ≤ 5 MB)'}
              </span>
            </label>
            <input
              id="edit-file-input"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleImageChange}
              hidden
            />
          </div>

          <div className="modal-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onClose}
              disabled={saving}
            >
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving…' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default EditProductModal;
