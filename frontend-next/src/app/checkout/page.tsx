'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, ShieldCheck } from 'lucide-react';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import {
  ApiError,
  checkoutOrder,
  fetchProducts,
  verifyOrderPayment,
} from '@/lib/api';
import { formatINR } from '@/lib/format';
import { loadRazorpayScript } from '@/lib/razorpay';
import type { Product, ShippingAddress } from '@/lib/types';

function makeUuid(): string {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export default function CheckoutPage() {
  const router = useRouter();
  const { user, token, loading: authLoading } = useAuth();
  const { cartItems, refreshCart } = useCart();

  const [products, setProducts] = useState<Product[]>([]);
  const [address, setAddress] = useState<ShippingAddress>({
    fullName: '',
    phone: '',
    line1: '',
    line2: '',
    city: '',
    state: '',
    postalCode: '',
    country: 'India',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingOrderId, setPendingOrderId] = useState<string | null>(null);

  // Persist Idempotency-Key per checkout attempt so double-clicks reuse the exact same key.
  const idempotencyKeyRef = useRef<string>(makeUuid());
  const attemptSignatureRef = useRef<string>('');

  useEffect(() => {
    if (user && !address.fullName) {
      setAddress((prev) => ({ ...prev, fullName: user.name }));
    }
  }, [user, address.fullName]);

  useEffect(() => {
    let active = true;
    fetchProducts()
      .then((list) => {
        if (active) setProducts(list);
      })
      .catch(() => {
        if (active) setError('Could not load product details right now.');
      });
    return () => {
      active = false;
    };
  }, []);

  const lineItems = useMemo(() => {
    const byId = new Map<number, Product>(products.map((p) => [p.id, p]));
    return Object.entries(cartItems)
      .filter(([, qty]) => qty > 0)
      .map(([rawId, qty]) => ({
        productId: Number(rawId),
        quantity: qty,
        product: byId.get(Number(rawId)) ?? null,
      }));
  }, [cartItems, products]);

  const subtotal = useMemo(
    () =>
      lineItems.reduce(
        (sum, item) =>
          sum + (item.product ? item.product.new_price * item.quantity : 0),
        0,
      ),
    [lineItems],
  );

  // Rotate Idempotency-Key ONLY when cart items or shipping address change.
  const currentSignature = useMemo(
    () => JSON.stringify({ cartItems, address }),
    [cartItems, address],
  );

  useEffect(() => {
    if (
      attemptSignatureRef.current &&
      attemptSignatureRef.current !== currentSignature
    ) {
      idempotencyKeyRef.current = makeUuid();
      setPendingOrderId(null);
    }
    attemptSignatureRef.current = currentSignature;
  }, [currentSignature]);

  const rotateKey = useCallback(() => {
    idempotencyKeyRef.current = makeUuid();
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!token || submitting || lineItems.length === 0) return;

    setSubmitting(true);
    setError(null);

    const cleanAddress: ShippingAddress = {
      fullName: address.fullName.trim(),
      phone: address.phone.trim(),
      line1: address.line1.trim(),
      ...(address.line2?.trim() ? { line2: address.line2.trim() } : {}),
      city: address.city.trim(),
      state: address.state.trim(),
      postalCode: address.postalCode.trim(),
      country: address.country?.trim() || 'India',
    };

    try {
      const checkoutRes = await checkoutOrder(
        token,
        {
          shippingAddress: cleanAddress,
          items: lineItems.map((l) => ({
            productId: l.productId,
            quantity: l.quantity,
          })),
        },
        idempotencyKeyRef.current,
      );

      const orderId = checkoutRes.order._id;
      setPendingOrderId(orderId);

      // If idempotency replay returned a non-pending order (already paid/cancelled/failed), route to it.
      if (!checkoutRes.payment) {
        rotateKey();
        router.push(`/orders/${orderId}`);
        return;
      }

      const keyId =
        checkoutRes.payment.keyId ||
        process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID?.trim();

      if (!keyId) {
        setError(
          'Payment gateway key is missing. Your stock is reserved on the pending order below.',
        );
        return;
      }

      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        setError(
          'Could not load Razorpay Checkout script. Your order is saved as pending — view or cancel it below.',
        );
        return;
      }

      const rzp = new window.Razorpay({
        key: keyId,
        amount: checkoutRes.payment.amount,
        currency: checkoutRes.payment.currency,
        name: 'CrownMode',
        description: `Order ${checkoutRes.order.orderNumber}`,
        order_id: checkoutRes.payment.orderId,
        prefill: {
          name: cleanAddress.fullName,
          email: user?.email,
          contact: cleanAddress.phone,
        },
        theme: { color: '#333333' },
        handler: async (response) => {
          try {
            await verifyOrderPayment(token, {
              orderId,
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
            });
            rotateKey();
            await refreshCart();
            router.push(`/orders/${orderId}`);
          } catch (verifyErr) {
            setError(
              verifyErr instanceof Error
                ? verifyErr.message
                : 'Payment verification failed. Check your order status below.',
            );
          } finally {
            setSubmitting(false);
          }
        },
        modal: {
          ondismiss: () => {
            setSubmitting(false);
            setError(
              'Payment window closed before completion. Your stock is reserved briefly — view or cancel your pending order below.',
            );
          },
        },
      });

      rzp.on('payment.failed', () => {
        rotateKey();
        setSubmitting(false);
        setError(
          'Payment failed. View your order details below or retry checkout.',
        );
      });

      rzp.open();
      return;
    } catch (err) {
      if (err instanceof ApiError && err.status < 500) {
        rotateKey();
      }
      setError(
        err instanceof ApiError
          ? err.message
          : 'Could not initialize checkout. Please try again.',
      );
      setSubmitting(false);
    }
  };

  if (authLoading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12">
        <div className="h-48 animate-pulse rounded-3xl bg-neutral-200" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <h1 className="text-2xl font-bold text-[#333333]">
          Sign in to Checkout
        </h1>
        <p className="mt-2 text-sm text-neutral-500">
          Your guest cart items will automatically sync after signing in.
        </p>
        <Link
          href="/login?next=/checkout"
          className="mt-6 inline-flex rounded-full bg-[#333333] px-7 py-3 text-sm font-semibold text-[#FFD700]"
        >
          Login / Sign Up
        </Link>
      </div>
    );
  }

  if (lineItems.length === 0 && !pendingOrderId) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <h1 className="text-2xl font-bold text-[#333333]">Your cart is empty</h1>
        <Link
          href="/"
          className="mt-6 inline-flex rounded-full bg-[#333333] px-7 py-3 text-sm font-semibold text-[#FFD700]"
        >
          Continue Shopping
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="text-3xl font-extrabold tracking-tight text-[#333333]">
        Checkout
      </h1>

      {error && (
        <div className="mt-5 flex flex-col gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm text-rose-800 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
          {pendingOrderId && (
            <Link
              href={`/orders/${pendingOrderId}`}
              className="shrink-0 rounded-full bg-[#333333] px-4 py-1.5 text-xs font-semibold text-[#FFD700] hover:bg-black"
            >
              View Pending Order
            </Link>
          )}
        </div>
      )}

      <div className="mt-8 grid gap-8 lg:grid-cols-3">
        {/* Address form */}
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-3xl border border-neutral-200 bg-white p-6 sm:p-8 lg:col-span-2"
        >
          <h2 className="text-lg font-bold text-[#333333]">Shipping Address</h2>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-neutral-600">
                Full Name *
              </label>
              <input
                type="text"
                required
                maxLength={100}
                value={address.fullName}
                onChange={(e) =>
                  setAddress({ ...address, fullName: e.target.value })
                }
                className="w-full rounded-xl border border-neutral-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#333333]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-neutral-600">
                Phone Number *
              </label>
              <input
                type="tel"
                required
                placeholder="+919876543210"
                pattern="[+]?[0-9][0-9\s-]{7,14}"
                value={address.phone}
                onChange={(e) =>
                  setAddress({ ...address, phone: e.target.value })
                }
                className="w-full rounded-xl border border-neutral-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#333333]"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-neutral-600">
              Address Line 1 *
            </label>
            <input
              type="text"
              required
              maxLength={200}
              value={address.line1}
              onChange={(e) =>
                setAddress({ ...address, line1: e.target.value })
              }
              className="w-full rounded-xl border border-neutral-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#333333]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-neutral-600">
              Address Line 2 (Optional)
            </label>
            <input
              type="text"
              maxLength={200}
              value={address.line2 ?? ''}
              onChange={(e) =>
                setAddress({ ...address, line2: e.target.value })
              }
              className="w-full rounded-xl border border-neutral-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#333333]"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-neutral-600">
                City *
              </label>
              <input
                type="text"
                required
                maxLength={80}
                value={address.city}
                onChange={(e) =>
                  setAddress({ ...address, city: e.target.value })
                }
                className="w-full rounded-xl border border-neutral-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#333333]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-neutral-600">
                State *
              </label>
              <input
                type="text"
                required
                maxLength={80}
                value={address.state}
                onChange={(e) =>
                  setAddress({ ...address, state: e.target.value })
                }
                className="w-full rounded-xl border border-neutral-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#333333]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-neutral-600">
                PIN Code (6 digits) *
              </label>
              <input
                type="text"
                required
                pattern="[1-9][0-9]{5}"
                maxLength={6}
                placeholder="411001"
                value={address.postalCode}
                onChange={(e) =>
                  setAddress({ ...address, postalCode: e.target.value })
                }
                className="w-full rounded-xl border border-neutral-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#333333]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || lineItems.length === 0}
            className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#FFD700] px-8 py-3.5 text-sm font-bold text-[#333333] transition hover:bg-[#333333] hover:text-[#FFD700] disabled:opacity-50"
          >
            <ShieldCheck className="h-4 w-4" />
            {submitting
              ? 'Processing Checkout…'
              : `Pay ${formatINR(subtotal)} with Razorpay`}
          </button>
          <p className="text-center text-[11px] text-neutral-500">
            Protected by atomic stock reservation, idempotency keys &amp;
            server-side pricing.
          </p>
        </form>

        {/* Summary */}
        <div className="h-fit rounded-3xl border border-neutral-200 bg-white p-6">
          <h2 className="text-lg font-bold text-[#333333]">Items</h2>
          <div className="mt-4 space-y-3">
            {lineItems.map(({ productId, quantity, product }) => (
              <div key={productId} className="flex items-center gap-3 text-sm">
                <div className="relative h-14 w-12 shrink-0 overflow-hidden rounded-lg bg-neutral-100">
                  {product && (
                    <Image
                      src={product.image}
                      alt={product.name}
                      fill
                      sizes="48px"
                      className="object-cover object-top"
                    />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-[#333333]">
                    {product ? product.name : `Product #${productId}`}
                  </p>
                  <p className="text-xs text-neutral-500">Qty: {quantity}</p>
                </div>
                {product && (
                  <span className="font-semibold text-[#333333]">
                    {formatINR(product.new_price * quantity)}
                  </span>
                )}
              </div>
            ))}
          </div>

          <div className="mt-5 border-t border-neutral-200 pt-4 text-sm">
            <div className="flex justify-between font-extrabold text-[#333333]">
              <span>Estimated Total</span>
              <span>{formatINR(subtotal)}</span>
            </div>
          </div>

          {pendingOrderId && (
            <Link
              href={`/orders/${pendingOrderId}`}
              className="mt-4 inline-flex w-full items-center justify-center rounded-full border border-neutral-300 px-4 py-2 text-xs font-semibold text-[#333333] hover:border-[#333333]"
            >
              Open Pending Order
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
