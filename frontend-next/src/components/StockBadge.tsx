import { getStockBadge } from '@/lib/format';

export function StockBadge({
  stock,
  available = true,
  className = '',
}: {
  stock: number;
  available?: boolean;
  className?: string;
}) {
  const badge = getStockBadge(stock, available);
  const styles =
    badge.tone === 'in'
      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
      : badge.tone === 'low'
        ? 'bg-amber-50 text-amber-800 border-amber-200'
        : 'bg-rose-50 text-rose-700 border-rose-200';

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${styles} ${className}`}
    >
      {badge.label}
    </span>
  );
}
