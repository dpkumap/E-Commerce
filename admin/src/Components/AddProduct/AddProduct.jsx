import { useState } from 'react';
import { createProduct } from '../../lib/api';
import {
  findDuplicateSizes,
  normalizeSizeClient,
  parseTagsInput,
} from '../../lib/format';
import ProductGalleryManager from './ProductGalleryManager';
import ProductVariantsManager from './ProductVariantsManager';
import './AddProduct.css';

const INITIAL_FORM = {
  name: '',
  category: 'women',
  old_price: '',
  new_price: '',
  stock: '10',
  available: true,
  description: '',
  tags: '',
};

const AddProduct = () => {
  const [form, setForm] = useState(INITIAL_FORM);
  const [images, setImages] = useState([]);
  const [useVariants, setUseVariants] = useState(false);
  const [sizeType, setSizeType] = useState('none');
  const [variants, setVariants] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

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
    setSuccess('');

    if (images.length === 0) {
      setError('Please upload or add at least 1 product image.');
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

    setSubmitting(true);
    try {
      const payload = {
        name: form.name.trim(),
        image: images[0],
        images,
        category: form.category,
        old_price: oldPrice,
        new_price: newPrice,
        stock: useVariants
          ? preparedVariants.reduce((sum, v) => sum + v.stock, 0)
          : stock,
        sizeType: useVariants ? sizeType : 'none',
        variants: useVariants ? preparedVariants : [],
        available: Boolean(form.available),
        tags: parseTagsInput(form.tags),
        ...(form.description.trim()
          ? { description: form.description.trim() }
          : {}),
      };

      const created = await createProduct(payload);
      setSuccess(`Product #${created.id} ("${created.name}") added successfully.`);
      setForm(INITIAL_FORM);
      setImages([]);
      setUseVariants(false);
      setSizeType('none');
      setVariants([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add product.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form className="add-product" onSubmit={handleSubmit}>
      <h1>Add Product</h1>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <div className="addproduct-itemfield">
        <label htmlFor="add-name">Product Title *</label>
        <input
          id="add-name"
          name="name"
          type="text"
          required
          minLength={2}
          maxLength={160}
          value={form.name}
          onChange={handleChange}
          placeholder="e.g. Men Olive Slim Fit Bomber Jacket"
        />
      </div>

      <div className="addproduct-grid-3">
        <div className="addproduct-itemfield">
          <label htmlFor="add-old-price">MRP / Old Price (₹) *</label>
          <input
            id="add-old-price"
            name="old_price"
            type="number"
            min="0"
            step="1"
            required
            value={form.old_price}
            onChange={handleChange}
            placeholder="2499"
          />
        </div>

        <div className="addproduct-itemfield">
          <label htmlFor="add-new-price">Offer Price (₹) *</label>
          <input
            id="add-new-price"
            name="new_price"
            type="number"
            min="0"
            step="1"
            required
            value={form.new_price}
            onChange={handleChange}
            placeholder="1499"
          />
        </div>

        <div className="addproduct-itemfield">
          <label htmlFor="add-stock">
            {useVariants ? 'Stock (Auto from Sizes)' : 'Stock *'}
          </label>
          <input
            id="add-stock"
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
            placeholder="10"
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
        disabled={submitting}
      />

      <div className="addproduct-grid-2">
        <div className="addproduct-itemfield">
          <label htmlFor="add-category">Category *</label>
          <select
            id="add-category"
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
          <label htmlFor="add-tags">Tags (comma-separated)</label>
          <input
            id="add-tags"
            name="tags"
            type="text"
            value={form.tags}
            onChange={handleChange}
            placeholder="jacket, winter, casual"
          />
        </div>
      </div>

      <div className="addproduct-itemfield">
        <label htmlFor="add-description">Description</label>
        <textarea
          id="add-description"
          name="description"
          maxLength={2000}
          value={form.description}
          onChange={handleChange}
          placeholder="Concise factual description used on the storefront and AI search embeddings"
        />
      </div>

      <label className="addproduct-checkbox">
        <input
          type="checkbox"
          name="available"
          checked={form.available}
          onChange={handleChange}
        />
        Available for sale (visible in search &amp; AI recommendations)
      </label>

      <ProductGalleryManager
        images={images}
        onChange={setImages}
        disabled={submitting}
        inputId="add-gallery-file-input"
      />

      <div>
        <button
          type="submit"
          disabled={submitting}
          className="btn btn-primary"
          style={{ padding: '12px 28px', fontSize: '14px' }}
        >
          {submitting ? 'Uploading & Saving…' : 'Add Product'}
        </button>
      </div>
    </form>
  );
};

export default AddProduct;
