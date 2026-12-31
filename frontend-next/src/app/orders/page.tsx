'use client';

import Link from 'next/link';
import { Package } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  BuyAgainButton,
  type BuyAgainResult,
} from '@/components/BuyAgainButton';
import { OrderStatusBadge } from '@/components/OrderStatusBadge';
import { useAuth } from '@/context/AuthContext';
import { ApiError, fetchMyOrders } from '@/lib/api';
import { formatDateTime, formatINR } from '@/lib/format';
import type { Order } from '@/lib/types';

export default function OrdersPage() {
  const { user, token, loading: authLoading } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [buyAgainResult, setBuyAgainResult] = useState<BuyAgainResult | null>(
    null,
  );

  useEffect(() => {
    if (authLoading) return;
    if (!token) {
      setLoading(false);
      return;
    }

    let active = true;
    fetchMyOrders(token, 1, 20)
      .then((res) => {
        if (active) setOrders(res.orders);
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof ApiError
              ? err.message
              : 'Could not load your orders.',
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [token, authLoading]);

  if (authLoading || loading) {
    return (
      <div className="mx-auto max-w-[1440px] px-4 py-12 sm:px-6 lg:px-12">
        <div className="h-56 animate-pulse rounded-xl border border-[#E6E3DC] bg-[#EFECE6] dark:border-[#383838] dark:bg-[#222222]" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center sm:px-6">
        <div className="rounded-xl border border-[#E6E3DC] bg-white px-6 py-12 dark:border-[#383838] dark:bg-[#222222]">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#74706A] dark:text-[#AAA69E]">
            Account &bull; Orders
          </p>
          <h1 className="mt-3 font-display text-2xl font-semibold text-[#1E1E1E] sm:text-3xl dark:text-[#F5F3EF]">
            Your Orders
          </h1>
          <p className="mt-2 text-sm text-[#74706A] dark:text-[#AAA69E]">
            Login to view your CrownMode order history.
          </p>
          <Link
            href="/login?next=/orders"
            className="mt-6 inline-flex rounded-lg bg-[#1E1E1E] px-7 py-3 text-sm font-semibold tracking-wide text-[#F8F7F4] transition-opacity hover:opacity-90 dark:bg-[#F5F3EF] dark:text-[#171717]"
          >
            Login
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-12 lg:py-12">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E6E3DC] pb-6 dark:border-[#383838]">
        <div className="flex flex-col gap-1">
          <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#74706A] dark:text-[#AAA69E]">
            Account &bull; Orders
          </span>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-[#1E1E1E] sm:text-4xl dark:text-[#F5F3EF]">
            Your Orders
          </h1>
        </div>
        <p className="text-sm text-[#74706A] tabular-nums dark:text-[#AAA69E]">
          {orders.length} {orders.length === 1 ? 'order' : 'orders'}
        </p>
      </div>

      {error && (
        <div className="mt-6 rounded-xl border border-[#B42318]/30 bg-[#B42318]/5 px-5 py-4 text-sm text-[#B42318] dark:border-[#F87171]/35 dark:bg-[#F87171]/10 dark:text-[#FCA5A5]">
          {error}
        </div>
      )}

      {buyAgainResult && (
        <div
          className={`mt-6 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-5 py-3.5 text-sm font-medium ${
            buyAgainResult.tone === 'success'
              ? 'border-[#2D6A4F]/30 bg-[#2D6A4F]/10 text-[#2D6A4F] dark:border-[#6EE7B7]/35 dark:bg-[#6EE7B7]/10 dark:text-[#6EE7B7]'
              : buyAgainResult.tone === 'warning'
                ? 'border-[#9A6700]/30 bg-[#9A6700]/10 text-[#9A6700] dark:border-[#FBBF24]/35 dark:bg-[#FBBF24]/10 dark:text-[#FCD34D]'
                : 'border-[#B42318]/30 bg-[#B42318]/5 text-[#B42318] dark:border-[#F87171]/35 dark:bg-[#F87171]/10 dark:text-[#FCA5A5]'
          }`}
        >
          <span>{buyAgainResult.message}</span>
          {buyAgainResult.addedCount > 0 && (
            <Link
              href="/cart"
              className="font-semibold underline underline-offset-4"
            >
              View Cart
            </Link>
          )}
        </div>
      )}

      {orders.length === 0 ? (
        <div className="mt-8 rounded-xl border border-[#E6E3DC] bg-white px-6 py-16 text-center dark:border-[#383838] dark:bg-[#222222]">
          <Package className="mx-auto h-10 w-10 text-[#74706A] dark:text-[#AAA69E]" />
          <h2 className="mt-4 font-display text-2xl font-semibold text-[#1E1E1E] dark:text-[#F5F3EF]">
            No orders yet
          </h2>
          <p className="mt-2 text-sm text-[#74706A] dark:text-[#AAA69E]">
            When you place an order, its status and snapshot will appear here.
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex rounded-lg bg-[#1E1E1E] px-6 py-3 text-sm font-semibold tracking-wide text-[#F8F7F4] transition-opacity hover:opacity-90 dark:bg-[#F5F3EF] dark:text-[#171717]"
          >
            Start Shopping
          </Link>
        </div>
      ) : (
        <div className="mt-8 space-y-4">
          {orders.map((order) => (
            <div
              key={order._id}
              className="flex flex-col gap-3 rounded-xl border border-[#E6E3DC] bg-white p-5 transition-colors hover:border-[#C9A227] sm:flex-row sm:items-center sm:justify-between sm:p-6 dark:border-[#383838] dark:bg-[#222222] dark:hover:border-[#D4B13E]"
            >
              <Link href={`/orders/${order._id}`} className="group min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-mono text-sm font-semibold tracking-wide text-[#1E1E1E] tabular-nums group-hover:text-[#C9A227] dark:text-[#F5F3EF] dark:group-hover:text-[#D4B13E]">
                    #{order.orderNumber}
                  </span>
                  <OrderStatusBadge status={order.status} />
                </div>
                <p className="mt-1.5 text-xs text-[#74706A] dark:text-[#AAA69E]">
                  Placed {formatDateTime(order.createdAt)} &bull;{' '}
                  {order.items.length}{' '}
                  {order.items.length === 1 ? 'item' : 'items'}
                  {(() => {
                    const sizes = order.items
                      .map((it) => it.size)
                      .filter(Boolean) as string[];
                    if (sizes.length === 0) return '';
                    return ` · ${sizes.length === 1 ? 'Size' : 'Sizes'}: ${sizes.join(', ')}`;
                  })()}
                </p>
              </Link>
              <div className="flex flex-wrap items-center justify-between gap-3 sm:flex-col sm:items-end sm:gap-2">
                <span className="font-display text-xl font-semibold text-[#1E1E1E] tabular-nums dark:text-[#F5F3EF]">
                  {formatINR(order.totalAmount)}
                </span>
                <div className="flex items-center gap-3">
                  <BuyAgainButton
                    orderId={order._id}
                    items={order.items}
                    onResult={setBuyAgainResult}
                  />
                  <Link
                    href={`/orders/${order._id}`}
                    className="text-xs font-semibold tracking-wide text-[#1E1E1E] transition-colors hover:text-[#C9A227] dark:text-[#F5F3EF] dark:hover:text-[#D4B13E]"
                  >
                    View Details &rarr;
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
