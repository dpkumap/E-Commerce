'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { useEffect, useState } from 'react';
import { OrderStatusBadge } from '@/components/OrderStatusBadge';
import { useAuth } from '@/context/AuthContext';
import { ApiError, cancelOrderById, fetchOrderById } from '@/lib/api';
import { formatDateTime, formatINR } from '@/lib/format';
import type { Order } from '@/lib/types';

export default function OrderDetailPage() {
  const params = useParams<{ id: string }>();
  const orderId = params?.id ?? '';
  const { user, token, loading: authLoading } = useAuth();

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading) return;
    if (!token || !orderId) {
      setLoading(false);
      return;
    }

    let active = true;
    fetchOrderById(token, orderId)
      .then((res) => {
        if (active) setOrder(res);
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof ApiError
              ? err.message
              : 'Could not load order details.',
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [token, orderId, authLoading]);

  const handleCancel = async () => {
    if (!token || !order || order.status !== 'pending' || cancelling) return;
    setCancelling(true);
    setError(null);
    try {
      const res = await cancelOrderById(token, order._id);
      setOrder(res.order);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Could not cancel order.',
      );
    } finally {
      setCancelling(false);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="mx-auto max-w-[1440px] px-4 py-12 sm:px-6 lg:px-12">
        <div className="h-64 animate-pulse rounded-xl border border-[#E6E3DC] bg-[#EFECE6] dark:border-[#383838] dark:bg-[#222222]" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center sm:px-6">
        <div className="rounded-xl border border-[#E6E3DC] bg-white px-6 py-12 dark:border-[#383838] dark:bg-[#222222]">
          <h1 className="font-display text-2xl font-semibold text-[#1E1E1E] sm:text-3xl dark:text-[#F5F3EF]">
            Sign in required
          </h1>
          <Link
            href={`/login?next=/orders/${orderId}`}
            className="mt-6 inline-flex rounded-lg bg-[#1E1E1E] px-7 py-3 text-sm font-semibold tracking-wide text-[#F8F7F4] transition-opacity hover:opacity-90 dark:bg-[#F5F3EF] dark:text-[#171717]"
          >
            Login
          </Link>
        </div>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center sm:px-6">
        <div className="rounded-xl border border-[#E6E3DC] bg-white px-6 py-12 dark:border-[#383838] dark:bg-[#222222]">
          <h1 className="font-display text-2xl font-semibold text-[#1E1E1E] sm:text-3xl dark:text-[#F5F3EF]">
            Order unavailable
          </h1>
          <p className="mt-2 text-sm text-[#74706A] dark:text-[#AAA69E]">
            {error ?? 'We could not find this order.'}
          </p>
          <Link
            href="/orders"
            className="mt-6 inline-flex rounded-lg bg-[#1E1E1E] px-6 py-3 text-sm font-semibold tracking-wide text-[#F8F7F4] transition-opacity hover:opacity-90 dark:bg-[#F5F3EF] dark:text-[#171717]"
          >
            Back to Orders
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-12 lg:py-12">
      <Link
        href="/orders"
        className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wide text-[#74706A] transition-colors hover:text-[#C9A227] dark:text-[#AAA69E] dark:hover:text-[#D4B13E]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to My Orders
      </Link>

      <div className="mt-4 flex flex-wrap items-end justify-between gap-4 border-b border-[#E6E3DC] pb-6 dark:border-[#383838]">
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#74706A] dark:text-[#AAA69E]">
            Order Detail
          </span>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <h1 className="font-mono text-2xl font-semibold tracking-tight text-[#1E1E1E] tabular-nums sm:text-3xl dark:text-[#F5F3EF]">
              #{order.orderNumber}
            </h1>
            <OrderStatusBadge status={order.status} />
          </div>
          <p className="mt-1.5 text-xs text-[#74706A] dark:text-[#AAA69E]">
            Placed on {formatDateTime(order.createdAt)} &bull; Stock state:{' '}
            <span className="rounded-sm bg-[#EFECE6] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#1E1E1E] dark:bg-[#2A2A2A] dark:text-[#F5F3EF]">
              {order.stockState}
            </span>
          </p>
        </div>

        {order.status === 'pending' && (
          <button
            type="button"
            disabled={cancelling}
            onClick={handleCancel}
            className="rounded-lg border border-[#B42318] bg-transparent px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.08em] text-[#B42318] transition-colors hover:bg-[#B42318] hover:text-white disabled:opacity-50 dark:border-[#F87171] dark:text-[#FCA5A5] dark:hover:bg-[#B42318] dark:hover:text-white"
          >
            {cancelling ? 'Cancelling…' : 'Cancel Pending Order'}
          </button>
        )}
      </div>

      {error && (
        <div className="mt-5 rounded-xl border border-[#B42318]/30 bg-[#B42318]/5 px-4 py-3 text-sm text-[#B42318] dark:border-[#F87171]/35 dark:bg-[#F87171]/10 dark:text-[#FCA5A5]">
          {error}
        </div>
      )}

      {order.failureReason && (
        <div className="mt-5 rounded-xl border border-[#9A6700]/30 bg-[#9A6700]/10 px-4 py-3 text-xs font-medium text-[#9A6700] dark:border-[#FBBF24]/35 dark:bg-[#FBBF24]/10 dark:text-[#FCD34D]">
          Note: {order.failureReason}
        </div>
      )}

      <div className="mt-8 grid gap-6 lg:grid-cols-12 lg:items-start lg:gap-8">
        {/* Ordered Items Snapshot */}
        <section className="min-w-0 space-y-4 rounded-xl border border-[#E6E3DC] bg-white p-5 sm:p-7 lg:col-span-7 dark:border-[#383838] dark:bg-[#222222]">
          <h2 className="border-b border-[#E6E3DC] pb-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#74706A] dark:border-[#383838] dark:text-[#AAA69E]">
            Line-Item Snapshot
          </h2>
          {order.items.map((item) => (
            <div
              key={`${item.productId}-${item.name}`}
              className="flex items-center gap-4 border-b border-[#E6E3DC] pb-4 last:border-b-0 last:pb-0 dark:border-[#383838]"
            >
              <div className="relative aspect-[3/4] w-14 shrink-0 overflow-hidden rounded-sm bg-[#EFECE6] dark:bg-[#2A2A2A]">
                <Image
                  src={item.image}
                  alt={item.name}
                  fill
                  sizes="56px"
                  className="object-cover object-top"
                />
              </div>
              <div className="min-w-0 flex-1">
                <Link
                  href={`/product/${item.productId}`}
                  className="text-sm font-semibold text-[#1E1E1E] transition-colors hover:text-[#C9A227] dark:text-[#F5F3EF] dark:hover:text-[#D4B13E]"
                >
                  {item.name}
                </Link>
                <p className="mt-0.5 text-xs text-[#74706A] tabular-nums dark:text-[#AAA69E]">
                  {formatINR(item.unitPrice)} &times; {item.quantity}
                </p>
              </div>
              <span className="shrink-0 text-sm font-semibold text-[#1E1E1E] tabular-nums dark:text-[#F5F3EF]">
                {formatINR(item.lineTotal)}
              </span>
            </div>
          ))}

          <div className="flex items-baseline justify-between border-t border-[#E6E3DC] pt-4 tabular-nums dark:border-[#383838]">
            <span className="text-sm font-semibold text-[#1E1E1E] dark:text-[#F5F3EF]">
              Total Paid / Payable
            </span>
            <span className="font-display text-2xl font-semibold text-[#1E1E1E] dark:text-[#F5F3EF]">
              {formatINR(order.totalAmount)}
            </span>
          </div>
        </section>

        {/* Shipping & Payment Details */}
        <aside className="min-w-0 space-y-6 rounded-xl border border-[#E6E3DC] bg-white p-5 text-sm sm:p-7 lg:col-span-5 dark:border-[#383838] dark:bg-[#222222]">
          <div>
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#74706A] dark:text-[#AAA69E]">
              Shipping Destination
            </h2>
            <p className="mt-2 font-semibold text-[#1E1E1E] dark:text-[#F5F3EF]">
              {order.shippingAddress.fullName}
            </p>
            <p className="text-[#74706A] dark:text-[#AAA69E]">
              {order.shippingAddress.line1}
            </p>
            {order.shippingAddress.line2 && (
              <p className="text-[#74706A] dark:text-[#AAA69E]">
                {order.shippingAddress.line2}
              </p>
            )}
            <p className="text-[#74706A] tabular-nums dark:text-[#AAA69E]">
              {order.shippingAddress.city}, {order.shippingAddress.state} —{' '}
              {order.shippingAddress.postalCode}
            </p>
            <p className="text-[#74706A] tabular-nums dark:text-[#AAA69E]">
              {order.shippingAddress.phone}
            </p>
          </div>

          <div className="border-t border-[#E6E3DC] pt-5 dark:border-[#383838]">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#74706A] dark:text-[#AAA69E]">
              Payment Details
            </h2>
            <p className="mt-2 text-xs text-[#74706A] dark:text-[#AAA69E]">
              Provider:{' '}
              <span className="font-semibold capitalize text-[#1E1E1E] dark:text-[#F5F3EF]">
                {order.paymentProvider}
              </span>
            </p>
            {order.providerPaymentId && (
              <p className="mt-1.5 break-all font-mono text-[11px] text-[#74706A] dark:text-[#AAA69E]">
                Payment: {order.providerPaymentId}
              </p>
            )}
            {order.paidAt && (
              <p className="mt-1.5 text-xs font-medium text-[#2D6A4F] dark:text-[#6EE7B7]">
                Paid on {formatDateTime(order.paidAt)}
              </p>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
