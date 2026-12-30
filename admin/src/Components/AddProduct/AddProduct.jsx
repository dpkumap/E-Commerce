import { useState } from 'react';
import uploadArea from '../../assets/upload_area.svg';
import { createProduct, uploadProductImage } from '../../lib/api';
import { parseTagsInput, validateProductImageFile } from '../../lib/format';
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
  const [imageFile, setImageFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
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
    setSuccess('');

    const imageErr = validateProductImageFile(imageFile);
    if (imageErr) {
      setError(imageErr);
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

    setSubmitting(true);
    try {
      const imageUrl = await uploadProductImage(imageFile);

      const payload = {
        name: form.name.trim(),
        image: imageUrl,
        category: form.category,
        old_price: oldPrice,
        new_price: newPrice,
        stock,
        available: Boolean(form.available),
        tags: parseTagsInput(form.tags),
        ...(form.description.trim()
          ? { description: form.description.trim() }
          : {}),
      };

      const created = await createProduct(payload);
      setSuccess(`Product #${created.id} ("${created.name}") added successfully.`);
      setForm(INITIAL_FORM);
      setImageFile(null);
      setPreviewUrl('');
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
          <label htmlFor="add-stock">Stock *</label>
          <input
            id="add-stock"
            name="stock"
            type="number"
            min="0"
            step="1"
            required
            value={form.stock}
            onChange={handleChange}
            placeholder="10"
          />
        </div>
      </div>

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

      <div className="addproduct-itemfield">
        <span>Product Image *</span>
        <label htmlFor="add-file-input" className="addproduct-upload-box">
          <img
            src={previewUrl || uploadArea}
            className="addproduct-thumnail-img"
            alt="Product preview"
          />
          <span className="addproduct-upload-hint">
            {imageFile
              ? imageFile.name
              : 'Click to upload JPEG, PNG, or WebP (max 5 MB)'}
          </span>
        </label>
        <input
          id="add-file-input"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={handleImageChange}
          hidden
        />
      </div>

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
