/* eslint-disable react/prop-types */
import { findDuplicateSizes, normalizeSizeClient } from '../../lib/format';
import './ProductVariantsManager.css';

const MAX_VARIANTS = 20;

const SIZE_PRESETS = [
  { label: 'Alpha', type: 'alpha', sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'] },
  { label: 'Waist', type: 'numeric', sizes: ['28', '30', '32', '34', '36'] },
  { label: 'Chest/Shirt', type: 'numeric', sizes: ['38', '40', '42', '44'] },
  {
    label: 'Footwear',
    type: 'footwear',
    sizes: ['UK 6', 'UK 7', 'UK 8', 'UK 9', 'UK 10', 'UK 11'],
  },
  {
    label: 'Kids',
    type: 'kids',
    sizes: ['2-3Y', '4-5Y', '6-7Y', '8-9Y', '10-12Y'],
  },
  { label: 'One Size', type: 'one-size', sizes: ['FREE SIZE'] },
];

const ProductVariantsManager = ({
  useVariants,
  onToggleMode,
  sizeType,
  onSizeTypeChange,
  variants,
  onVariantsChange,
  productId = null,
  disabled = false,
}) => {
  const duplicates = findDuplicateSizes(variants);
  const rolledUpStock = variants.reduce(
    (sum, v) => sum + (Number.isInteger(Number(v.stock)) && Number(v.stock) >= 0 ? Number(v.stock) : 0),
    0,
  );

  const suggestSku = (size) => {
    const clean = normalizeSizeClient(size).replace(/[^A-Z0-9]+/g, '-');
    if (!clean) return '';
    return productId ? `CM-${productId}-${clean}` : `CM-NEW-${clean}`;
  };

  const applyPreset = (preset) => {
    const existing = new Set(variants.map((v) => normalizeSizeClient(v.size)));
    const next = [...variants];
    for (const s of preset.sizes) {
      if (next.length >= MAX_VARIANTS) break;
      const norm = normalizeSizeClient(s);
      if (existing.has(norm)) continue;
      existing.add(norm);
      next.push({
        size: norm,
        stock: 0,
        sku: suggestSku(norm),
      });
    }
    onSizeTypeChange(preset.type);
    onVariantsChange(next);
  };

  const addEmptyRow = () => {
    if (variants.length >= MAX_VARIANTS) return;
    onVariantsChange([...variants, { size: '', stock: 0, sku: '' }]);
  };

  const updateRow = (idx, field, value) => {
    const next = variants.map((row, i) =>
      i === idx ? { ...row, [field]: value } : row,
    );
    onVariantsChange(next);
  };

  const handleSizeBlur = (idx) => {
    const row = variants[idx];
    if (!row) return;
    const norm = normalizeSizeClient(row.size);
    const next = variants.map((item, i) => {
      if (i !== idx) return item;
      return {
        ...item,
        size: norm,
        sku: item.sku || (norm ? suggestSku(norm) : ''),
      };
    });
    onVariantsChange(next);
  };

  const removeRow = (idx) => {
    onVariantsChange(variants.filter((_, i) => i !== idx));
  };

  return (
    <div className="variants-manager">
      <div className="variants-header">
        <span className="variants-title">Inventory &amp; Sizes</span>
        <div className="variants-mode-toggle" role="group" aria-label="Inventory mode">
          <button
            type="button"
            disabled={disabled}
            onClick={() => onToggleMode(false)}
            className={`variants-mode-btn ${!useVariants ? 'active' : ''}`}
          >
            Single stock
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={() => onToggleMode(true)}
            className={`variants-mode-btn ${useVariants ? 'active' : ''}`}
          >
            Manage by size
          </button>
        </div>
      </div>

      {useVariants && (
        <>
          <div className="variants-presets">
            {SIZE_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                disabled={disabled || variants.length >= MAX_VARIANTS}
                onClick={() => applyPreset(preset)}
                className="variants-preset-btn"
              >
                + {preset.label}
              </button>
            ))}
          </div>

          {duplicates.length > 0 && (
            <div className="variants-dup-error">
              Duplicate size(s): {duplicates.join(', ')}. Each size must be unique.
            </div>
          )}

          {variants.length > 0 && (
            <div className="variants-rows">
              <div className="variants-row variants-row-head">
                <span>Size</span>
                <span>Stock</span>
                <span>SKU (optional)</span>
                <span aria-hidden="true" />
              </div>

              {variants.map((row, idx) => (
                <div key={idx} className="variants-row">
                  <input
                    type="text"
                    placeholder="e.g. M or UK 8.5"
                    disabled={disabled}
                    maxLength={20}
                    value={row.size}
                    onChange={(e) => updateRow(idx, 'size', e.target.value)}
                    onBlur={() => handleSizeBlur(idx)}
                  />
                  <input
                    type="number"
                    min="0"
                    step="1"
                    disabled={disabled}
                    value={row.stock}
                    onChange={(e) => updateRow(idx, 'stock', e.target.value)}
                  />
                  <input
                    type="text"
                    placeholder={suggestSku(row.size) || 'CM-ID-SIZE'}
                    disabled={disabled}
                    maxLength={40}
                    value={row.sku ?? ''}
                    onChange={(e) => updateRow(idx, 'sku', e.target.value)}
                  />
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => removeRow(idx)}
                    className="btn btn-danger"
                    style={{ padding: '6px 10px', fontSize: '12px' }}
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="variants-summary">
            <button
              type="button"
              disabled={disabled || variants.length >= MAX_VARIANTS}
              onClick={addEmptyRow}
              className="btn btn-secondary"
              style={{ padding: '6px 12px', fontSize: '12px' }}
            >
              + Add Size Row ({variants.length}/{MAX_VARIANTS})
            </button>
            <span>
              Total stock: {rolledUpStock} units — auto-computed from sizes
              {sizeType && sizeType !== 'none' ? ` (${sizeType})` : ''}
            </span>
          </div>
        </>
      )}
    </div>
  );
};

export default ProductVariantsManager;
