/* eslint-disable react/prop-types */
import { useRef, useState } from 'react';
import { uploadProductImages } from '../../lib/api';
import { validateProductImageFile } from '../../lib/format';
import './ProductGalleryManager.css';

const MAX_GALLERY_IMAGES = 6;

const ProductGalleryManager = ({
  images,
  onChange,
  disabled = false,
  inputId = 'gallery-file-input',
}) => {
  const fileInputRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [urlInput, setUrlInput] = useState('');
  const [error, setError] = useState('');

  const remaining = Math.max(0, MAX_GALLERY_IMAGES - images.length);

  const handleFilesSelected = async (e) => {
    const selected = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (selected.length === 0) return;

    setError('');
    if (remaining <= 0) {
      setError(`Gallery limit of ${MAX_GALLERY_IMAGES} images reached.`);
      return;
    }

    const filesToUpload = selected.slice(0, remaining);
    if (selected.length > remaining) {
      setError(
        `Only ${remaining} slot(s) remaining; uploading the first ${remaining} selected image(s).`,
      );
    }

    for (const file of filesToUpload) {
      const err = validateProductImageFile(file);
      if (err) {
        setError(`${file.name}: ${err}`);
        return;
      }
    }

    setUploading(true);
    try {
      const urls = await uploadProductImages(filesToUpload);
      const merged = [];
      const seen = new Set();
      for (const u of [...images, ...urls]) {
        if (u && !seen.has(u)) {
          seen.add(u);
          merged.push(u);
        }
      }
      onChange(merged.slice(0, MAX_GALLERY_IMAGES));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to upload image(s).',
      );
    } finally {
      setUploading(false);
    }
  };

  const handleAddUrl = () => {
    setError('');
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    if (remaining <= 0) {
      setError(`Gallery limit of ${MAX_GALLERY_IMAGES} images reached.`);
      return;
    }
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== 'https:') {
        setError('Only valid https:// image URLs are allowed.');
        return;
      }
    } catch {
      setError('Please enter a valid https:// image URL.');
      return;
    }
    if (images.includes(trimmed)) {
      setError('That image URL is already in the gallery.');
      return;
    }
    onChange([...images, trimmed]);
    setUrlInput('');
  };

  const handleSetCover = (idx) => {
    if (idx <= 0 || idx >= images.length) return;
    const next = [...images];
    const [picked] = next.splice(idx, 1);
    next.unshift(picked);
    onChange(next);
  };

  const handleMove = (idx, dir) => {
    const target = idx + dir;
    if (target < 0 || target >= images.length) return;
    const next = [...images];
    const temp = next[idx];
    next[idx] = next[target];
    next[target] = temp;
    onChange(next);
  };

  const handleRemove = (idx) => {
    if (images.length <= 1) {
      setError('A product must keep at least 1 image.');
      return;
    }
    setError('');
    onChange(images.filter((_, i) => i !== idx));
  };

  const isLocked = disabled || uploading;

  return (
    <div className="gallery-manager">
      <div className="gallery-manager-header">
        <span className="gallery-manager-label">Product Gallery *</span>
        <span className="gallery-manager-count">
          {images.length} / {MAX_GALLERY_IMAGES} images
        </span>
      </div>

      {error && <div className="gallery-error">{error}</div>}

      {images.length > 0 && (
        <div className="gallery-manager-grid">
          {images.map((url, idx) => (
            <div
              key={`${url}-${idx}`}
              className={`gallery-thumb-card ${idx === 0 ? 'is-cover' : ''}`}
            >
              <div className="gallery-thumb-media">
                <img src={url} alt={`Product angle ${idx + 1}`} />
                {idx === 0 && (
                  <span className="gallery-cover-badge">Cover</span>
                )}
              </div>

              <div className="gallery-thumb-actions">
                {idx !== 0 && (
                  <button
                    type="button"
                    className="gallery-mini-btn full"
                    disabled={isLocked}
                    onClick={() => handleSetCover(idx)}
                  >
                    Set as Cover
                  </button>
                )}

                <div className="gallery-thumb-row">
                  <button
                    type="button"
                    className="gallery-mini-btn"
                    aria-label="Move left"
                    disabled={isLocked || idx === 0}
                    onClick={() => handleMove(idx, -1)}
                  >
                    ←
                  </button>
                  <button
                    type="button"
                    className="gallery-mini-btn"
                    aria-label="Move right"
                    disabled={isLocked || idx === images.length - 1}
                    onClick={() => handleMove(idx, 1)}
                  >
                    →
                  </button>
                  <button
                    type="button"
                    className="gallery-mini-btn danger"
                    aria-label="Remove image"
                    disabled={isLocked || images.length <= 1}
                    onClick={() => handleRemove(idx)}
                  >
                    ×
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="gallery-add-controls">
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <label
            htmlFor={inputId}
            className={`gallery-upload-trigger ${isLocked || remaining <= 0 ? 'disabled' : ''}`}
          >
            {uploading
              ? 'Uploading images…'
              : remaining <= 0
                ? 'Gallery full (6 / 6)'
                : `Upload Angle(s) (${remaining} left)`}
          </label>
          <input
            ref={fileInputRef}
            id={inputId}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            disabled={isLocked || remaining <= 0}
            onChange={(e) => void handleFilesSelected(e)}
            hidden
          />
          <span className="gallery-hint">
            JPEG, PNG, or WebP · max 5 MB each · Index 0 is the storefront cover
          </span>
        </div>

        {remaining > 0 && (
          <div className="gallery-url-row">
            <input
              type="url"
              value={urlInput}
              disabled={isLocked}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="Or paste an https:// image URL"
              aria-label="Add image URL"
            />
            <button
              type="button"
              className="btn btn-secondary"
              disabled={isLocked || !urlInput.trim()}
              onClick={handleAddUrl}
            >
              Add URL
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default ProductGalleryManager;
