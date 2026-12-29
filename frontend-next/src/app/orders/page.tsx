'use client';

import Link from 'next/link';
import { Package } from 'lucide-react';
import { useEffect, useState } from 'react';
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
      <div className="mx-auto max-w-5xl px-4 py-12">
        <div className="h-40 animate-pulse rounded-3xl bg-neutral-200" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <h1 className="text-2xl font-bold text-[#333333]">Your Orders</h1>
        <p className="mt-2 text-sm text-neutral-500">
          Login to view your CrownMode order history.
        </p>
        <Link
          href="/login?next=/orders"
          className="mt-6 inline-flex rounded-full bg-[#333333] px-7 py-3 text-sm font-semibold text-[#FFD700]"
        >
          Login
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="text-3xl font-extrabold tracking-tight text-[#333333]">
        My Orders
      </h1>

      {error && (
        <div className="mt-5 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm text-rose-700">
          {error}
        </div>
      )}

      {orders.length === 0 ? (
        <div className="mt-8 rounded-3xl border border-neutral-200 bg-white p-14 text-center">
          <Package className="mx-auto h-10 w-10 text-neutral-300" />
          <h2 className="mt-4 text-lg font-bold text-[#333333]">
            No orders yet
          </h2>
          <Link
            href="/"
            className="mt-6 inline-flex rounded-full bg-[#333333] px-6 py-2.5 text-sm font-semibold text-[#FFD700]"
          >
            Start Shopping
          </Link>
        </div>
      ) : (
        <div className="mt-8 space-y-4">
          {orders.map((order) => (
            <Link
              key={order._id}
              href={`/orders/${order._id}`}
              className="flex flex-col gap-3 rounded-2xl border border-neutral-200 bg-white p-5 transition hover:border-[#333333] sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-sm font-bold text-[#333333]">
                    {order.orderNumber}
                  </span>
                  <OrderStatusBadge status={order.status} />
                </div>
                <p className="mt-1 text-xs text-neutral-500">
                  {formatDateTime(order.createdAt)} · {order.items.length}{' '}
                  {order.items.length === 1 ? 'item' : 'items'}
                </p>
              </div>
              <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end">
                <span className="text-base font-extrabold text-[#333333]">
                  {formatINR(order.totalAmount)}
                </span>
                <span className="text-xs font-medium text-neutral-500 underline">
                  View details
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
