const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

export function formatINR(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return inrFormatter.format(safe);
}

export function getDiscountPercent(
  oldPrice: number,
  newPrice: number,
): number {
  if (!Number.isFinite(oldPrice) || oldPrice <= 0 || newPrice >= oldPrice) {
    return 0;
  }
  return Math.round(((oldPrice - newPrice) / oldPrice) * 100);
}

export function getCategoryLabel(category: string): string {
  if (category === 'men') return 'Men';
  if (category === 'women') return 'Women';
  if (category === 'kid') return 'Kids';
  return category;
}

export function getStockBadge(stock: number, available = true): {
  label: string;
  tone: 'in' | 'low' | 'out';
} {
  if (!available || stock <= 0) {
    return { label: 'Out of Stock', tone: 'out' };
  }
  if (stock <= 5) {
    return { label: `Only ${stock} left`, tone: 'low' };
  }
  return { label: 'In Stock', tone: 'in' };
}

export function formatDateTime(iso?: string): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}
