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
      ? 'text-[#2D6A4F] dark:text-[#6EE7B7]'
      : badge.tone === 'low'
        ? 'text-[#9A6700] dark:text-[#FBBF24]'
        : 'text-[#B42318] dark:text-[#F87171]';

  return (
    <span
      className={`inline-flex items-center rounded-sm text-xs font-semibold tracking-wide ${styles} ${className}`}
    >
      {badge.label}
    </span>
  );
}
