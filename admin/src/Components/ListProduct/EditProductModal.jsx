/* eslint-disable react/prop-types */
import { useState } from 'react';
import { updateProduct } from '../../lib/api';
import {
  findDuplicateSizes,
  normalizeSizeClient,
  parseTagsInput,
} from '../../lib/format';
import ProductGalleryManager from '../AddProduct/ProductGalleryManager';
import ProductVariantsManager from '../AddProduct/ProductVariantsManager';

function seedGallery(product) {
  if (Array.isArray(product?.images) && product.images.length > 0) {
    return product.images.slice(0, 6);
  }
  return product?.image ? [product.image] : [];
}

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
  const [images, setImages] = useState(() => seedGallery(product));
  const [useVariants, setUseVariants] = useState(
    () => Array.isArray(product.variants) && product.variants.length > 0,
  );
  const [sizeType, setSizeType] = useState(product.sizeType ?? 'none');
  const [variants, setVariants] = useState(() =>
    Array.isArray(product.variants)
      ? product.variants.map((v) => ({
          size: v.size,
          stock: String(v.stock ?? 0),
          sku: v.sku ?? '',
        }))
      : [],
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (images.length === 0) {
      setError('A product must have at least 1 image.');
      return;
    }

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

    const preparedVariants = [];
    if (useVariants) {
      if (variants.length === 0) {
        setError('Add at least one size row or switch back to Single stock.');
        return;
      }
      const dups = findDuplicateSizes(variants);
      if (dups.length > 0) {
        setError(`Duplicate variant size(s): ${dups.join(', ')}.`);
        return;
      }
      for (const row of variants) {
        const size = normalizeSizeClient(row.size);
        const qty = Number(row.stock);
        if (!size) {
          setError('Every variant row must have a size label.');
          return;
        }
        if (!Number.isInteger(qty) || qty < 0) {
          setError(`Stock for size "${size}" must be a non-negative whole number.`);
          return;
        }
        preparedVariants.push({
          size,
          stock: qty,
          ...(row.sku?.trim() ? { sku: row.sku.trim() } : {}),
        });
      }
    }

    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        category: form.category,
        old_price: oldPrice,
        new_price: newPrice,
        stock: useVariants
          ? preparedVariants.reduce((sum, v) => sum + v.stock, 0)
          : stock,
        sizeType: useVariants ? sizeType : 'none',
        variants: useVariants ? preparedVariants : [],
        available: Boolean(form.available),
        description: form.description.trim(),
        tags: parseTagsInput(form.tags),
        image: images[0],
        images,
      };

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
              <label htmlFor="edit-stock">
                {useVariants ? 'Stock (Auto from Sizes)' : 'Stock *'}
              </label>
              <input
                id="edit-stock"
                name="stock"
                type="number"
                min="0"
                step="1"
                required={!useVariants}
                disabled={useVariants}
                value={
                  useVariants
                    ? String(
                        variants.reduce(
                          (sum, v) => sum + (Number.isInteger(Number(v.stock)) && Number(v.stock) >= 0 ? Number(v.stock) : 0),
                          0,
                        ),
                      )
                    : form.stock
                }
                onChange={handleChange}
              />
            </div>
          </div>

          <ProductVariantsManager
            useVariants={useVariants}
            onToggleMode={(next) => {
              setUseVariants(next);
              if (next && sizeType === 'none') setSizeType('alpha');
            }}
            sizeType={sizeType}
            onSizeTypeChange={setSizeType}
            variants={variants}
            onVariantsChange={setVariants}
            productId={product.id}
            disabled={saving}
          />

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

          <ProductGalleryManager
            images={images}
            onChange={setImages}
            disabled={saving}
            inputId={`edit-gallery-file-input-${product.id}`}
          />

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
