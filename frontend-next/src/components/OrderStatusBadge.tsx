import type { OrderStatus } from '@/lib/types';

const STATUS_STYLES: Record<OrderStatus, string> = {
  pending:
    'border-[#9A6700]/30 bg-[#9A6700]/10 text-[#9A6700] dark:border-[#FBBF24]/35 dark:bg-[#FBBF24]/15 dark:text-[#FCD34D]',
  paid:
    'border-[#2D6A4F]/30 bg-[#2D6A4F]/10 text-[#2D6A4F] dark:border-[#6EE7B7]/35 dark:bg-[#6EE7B7]/15 dark:text-[#6EE7B7]',
  failed:
    'border-[#B42318]/30 bg-[#B42318]/10 text-[#B42318] dark:border-[#F87171]/35 dark:bg-[#F87171]/15 dark:text-[#FCA5A5]',
  cancelled:
    'border-[#E6E3DC] bg-[#EFECE6] text-[#74706A] dark:border-[#383838] dark:bg-[#2A2A2A] dark:text-[#AAA69E]',
  expired:
    'border-[#9A6700]/30 bg-[#EFECE6] text-[#9A6700] dark:border-[#FBBF24]/30 dark:bg-[#2A2A2A] dark:text-[#FBBF24]',
  refunded:
    'border-[#383838]/25 bg-[#EFECE6] text-[#1E1E1E] dark:border-[#AAA69E]/35 dark:bg-[#2A2A2A] dark:text-[#F5F3EF]',
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-sm border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] ${STATUS_STYLES[status] ?? STATUS_STYLES.cancelled}`}
    >
      {status}
    </span>
  );
}
