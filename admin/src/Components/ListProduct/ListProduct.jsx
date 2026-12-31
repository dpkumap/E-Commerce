import { useCallback, useEffect, useState } from 'react';
import { deleteProduct, fetchProducts } from '../../lib/api';
import {
  formatINR,
  getCategoryLabel,
  getStockBadgeInfo,
} from '../../lib/format';
import EditProductModal from './EditProductModal';
import './ListProduct.css';

const ListProduct = () => {
  const [products, setProducts] = useState([]);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [editingProduct, setEditingProduct] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const loadProducts = useCallback(async (category = '') => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchProducts(category);
      setProducts(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load products.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProducts(categoryFilter);
  }, [categoryFilter, loadProducts]);

  const handleDelete = async (product) => {
    const ok = window.confirm(
      `Delete product #${product.id} ("${product.name}")? This cannot be undone.`,
    );
    if (!ok) return;

    setDeletingId(product.id);
    setError('');
    setNotice('');
    try {
      await deleteProduct(product.id);
      setProducts((prev) => prev.filter((item) => item.id !== product.id));
      setNotice(`Deleted product #${product.id}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete product.');
    } finally {
      setDeletingId(null);
    }
  };

  const handleSaved = (updated) => {
    setProducts((prev) =>
      prev.map((item) => (item.id === updated.id ? updated : item)),
    );
    setEditingProduct(null);
    setNotice(`Updated product #${updated.id}.`);
  };

  return (
    <div className="list-product">
      <div className="list-header">
        <div>
          <h1>Products ({products.length})</h1>
        </div>

        <div className="list-filter-row">
          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
          >
            <option value="">All Categories</option>
            <option value="men">Men</option>
            <option value="women">Women</option>
            <option value="kid">Kid</option>
          </select>

          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => void loadProducts(categoryFilter)}
          >
            Refresh
          </button>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {notice && <div className="alert alert-success">{notice}</div>}

      {loading ? (
        <div className="page-loading">Loading products…</div>
      ) : products.length === 0 ? (
        <div className="page-loading">No products found.</div>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Image</th>
                <th>Product</th>
                <th>Category</th>
                <th>MRP</th>
                <th>Offer Price</th>
                <th>Stock</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {products.map((product) => {
                const badge = getStockBadgeInfo(
                  product.stock,
                  product.available !== false,
                );
                return (
                  <tr key={product.id}>
                    <td>
                      <img
                        className="listproduct-product-icon"
                        src={product.image}
                        alt={product.name}
                      />
                    </td>
                    <td className="product-title-cell">
                      {product.name}
                      <span className="product-id-sub">
                        ID #{product.id}
                        {product.description ? '' : ' · no description'}
                      </span>
                    </td>
                    <td>{getCategoryLabel(product.category)}</td>
                    <td>{formatINR(product.old_price)}</td>
                    <td>
                      <strong>{formatINR(product.new_price)}</strong>
                    </td>
                    <td>
                      {Array.isArray(product.variants) &&
                      product.variants.length > 0 ? (
                        <div className="variant-stock-pills">
                          {product.variants.map((v) => (
                            <span
                              key={v.size}
                              className={`variant-stock-pill ${
                                v.stock <= 0
                                  ? 'zero'
                                  : v.stock <= 5
                                    ? 'low'
                                    : ''
                              }`}
                            >
                              {v.size}:{v.stock}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className={`badge ${badge.className}`}>
                          {badge.label}
                        </span>
                      )}
                    </td>
                    <td>
                      <div className="row-actions">
                        <button
                          type="button"
                          className="btn btn-secondary"
                          onClick={() => setEditingProduct(product)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger"
                          disabled={deletingId === product.id}
                          onClick={() => void handleDelete(product)}
                        >
                          {deletingId === product.id ? 'Deleting…' : 'Delete'}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {editingProduct && (
        <EditProductModal
          product={editingProduct}
          onClose={() => setEditingProduct(null)}
          onSaved={handleSaved}
        />
      )}
    </div>
  );
};

export default ListProduct;
