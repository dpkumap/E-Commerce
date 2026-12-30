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
      <div className="mx-auto max-w-4xl px-4 py-12">
        <div className="h-56 animate-pulse rounded-3xl bg-neutral-200" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <h1 className="text-2xl font-bold text-[#333333]">Sign in required</h1>
        <Link
          href={`/login?next=/orders/${orderId}`}
          className="mt-6 inline-flex rounded-full bg-[#333333] px-7 py-3 text-sm font-semibold text-[#FFD700]"
        >
          Login
        </Link>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <h1 className="text-2xl font-bold text-[#333333]">Order unavailable</h1>
        <p className="mt-2 text-sm text-neutral-500">
          {error ?? 'We could not find this order.'}
        </p>
        <Link
          href="/orders"
          className="mt-6 inline-flex rounded-full bg-[#333333] px-6 py-2.5 text-sm font-semibold text-[#FFD700]"
        >
          Back to Orders
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      <Link
        href="/orders"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-500 hover:text-[#333333]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to My Orders
      </Link>

      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-mono text-2xl font-extrabold text-[#333333]">
              {order.orderNumber}
            </h1>
            <OrderStatusBadge status={order.status} />
          </div>
          <p className="mt-1 text-xs text-neutral-500">
            Placed on {formatDateTime(order.createdAt)} · Stock state:{' '}
            <span className="font-medium text-[#333333]">
              {order.stockState}
            </span>
          </p>
        </div>

        {order.status === 'pending' && (
          <button
            type="button"
            disabled={cancelling}
            onClick={handleCancel}
            className="rounded-full border border-rose-300 bg-white px-5 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-50 disabled:opacity-50"
          >
            {cancelling ? 'Cancelling…' : 'Cancel Pending Order'}
          </button>
        )}
      </div>

      {error && (
        <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {order.failureReason && (
        <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          Note: {order.failureReason}
        </div>
      )}

      <div className="mt-6 grid gap-6 md:grid-cols-3">
        {/* Items */}
        <div className="space-y-3 rounded-3xl border border-neutral-200 bg-white p-6 md:col-span-2">
          <h2 className="text-sm font-bold uppercase tracking-wider text-neutral-500">
            Ordered Items
          </h2>
          {order.items.map((item) => (
            <div
              key={`${item.productId}-${item.name}`}
              className="flex items-center gap-4 border-b border-neutral-100 pb-3 last:border-b-0 last:pb-0"
            >
              <div className="relative h-16 w-14 shrink-0 overflow-hidden rounded-xl bg-neutral-100">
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
                  className="text-sm font-semibold text-[#333333] hover:underline"
                >
                  {item.name}
                </Link>
                <p className="text-xs text-neutral-500">
                  {formatINR(item.unitPrice)} × {item.quantity}
                </p>
              </div>
              <span className="text-sm font-bold text-[#333333]">
                {formatINR(item.lineTotal)}
              </span>
            </div>
          ))}

          <div className="flex justify-between border-t border-neutral-200 pt-4 text-base font-extrabold text-[#333333]">
            <span>Total Paid / Payable</span>
            <span>{formatINR(order.totalAmount)}</span>
          </div>
        </div>

        {/* Shipping & payment */}
        <div className="space-y-5 rounded-3xl border border-neutral-200 bg-white p-6 text-sm">
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-neutral-500">
              Shipping Address
            </h2>
            <p className="mt-2 font-semibold text-[#333333]">
              {order.shippingAddress.fullName}
            </p>
            <p className="text-neutral-600">{order.shippingAddress.line1}</p>
            {order.shippingAddress.line2 && (
              <p className="text-neutral-600">{order.shippingAddress.line2}</p>
            )}
            <p className="text-neutral-600">
              {order.shippingAddress.city}, {order.shippingAddress.state} —{' '}
              {order.shippingAddress.postalCode}
            </p>
            <p className="text-neutral-600">{order.shippingAddress.phone}</p>
          </div>

          <div className="border-t border-neutral-100 pt-4">
            <h2 className="text-xs font-bold uppercase tracking-wider text-neutral-500">
              Payment Details
            </h2>
            <p className="mt-2 text-xs text-neutral-600">
              Provider:{' '}
              <span className="font-medium capitalize text-[#333333]">
                {order.paymentProvider}
              </span>
            </p>
            {order.providerPaymentId && (
              <p className="mt-1 break-all font-mono text-[11px] text-neutral-500">
                Payment: {order.providerPaymentId}
              </p>
            )}
            {order.paidAt && (
              <p className="mt-1 text-xs text-emerald-700">
                Paid on {formatDateTime(order.paidAt)}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
