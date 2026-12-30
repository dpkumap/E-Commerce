const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

export function formatINR(amount) {
  const safe = Number(amount);
  return inrFormatter.format(Number.isFinite(safe) ? safe : 0);
}

export function formatDateTime(iso) {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export function parseTagsInput(raw) {
  if (typeof raw !== 'string') return [];
  return raw
    .split(',')
    .map((tag) => tag.trim())
    .filter(Boolean)
    .slice(0, 20);
}

export function getCategoryLabel(category) {
  if (category === 'men') return 'Men';
  if (category === 'women') return 'Women';
  if (category === 'kid') return 'Kids';
  return category || '—';
}

export function getStockBadgeInfo(stock, available = true) {
  const qty = Number.isFinite(Number(stock)) ? Number(stock) : 0;
  if (!available) return { label: 'Hidden', className: 'badge-muted' };
  if (qty <= 0) return { label: 'Out of Stock', className: 'badge-danger' };
  if (qty <= 5) return { label: `Low (${qty})`, className: 'badge-warning' };
  return { label: `${qty} in stock`, className: 'badge-success' };
}

export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export function validateProductImageFile(file) {
  if (!file) return 'Please select a product image.';
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    return 'Unsupported file type. Allowed: JPEG, PNG, WebP.';
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return 'Image file size must be 5 MB or less.';
  }
  return null;
}

export function normalizeSizeClient(raw) {
  return String(raw ?? '')
    .trim()
    .replace(/\s+/g, ' ')
    .toUpperCase();
}

export function findDuplicateSizes(variants) {
  const counts = new Map();
  for (const v of variants) {
    const key = normalizeSizeClient(v.size);
    if (!key) continue;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .filter(([, count]) => count > 1)
    .map(([size]) => size);
}
