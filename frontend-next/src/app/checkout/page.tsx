'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, ArrowLeft, Lock, ShieldCheck } from 'lucide-react';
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
  fetchProductsByIds,
  verifyOrderPayment,
} from '@/lib/api';
import { parseCartKey } from '@/lib/cart-key';
import { formatINR } from '@/lib/format';
import { loadRazorpayScript } from '@/lib/razorpay';
import type { Product, SavedAddress, ShippingAddress } from '@/lib/types';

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
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(
    null,
  );

  // Persist Idempotency-Key per checkout attempt so double-clicks reuse the exact same key.
  const idempotencyKeyRef = useRef<string>(makeUuid());
  const attemptSignatureRef = useRef<string>('');
  const userEditedAddressRef = useRef<boolean>(false);
  const autoFilledRef = useRef<boolean>(false);

  const savedAddresses = useMemo(
    () => user?.addresses ?? [],
    [user?.addresses],
  );

  const applySavedAddress = useCallback((saved: SavedAddress) => {
    setSelectedAddressId(saved.id);
    setAddress({
      fullName: saved.fullName,
      phone: saved.phone,
      line1: saved.line1,
      line2: saved.line2 ?? '',
      city: saved.city,
      state: saved.state,
      postalCode: saved.postalCode,
      country: 'India',
    });
  }, []);

  useEffect(() => {
    if (!user || autoFilledRef.current || userEditedAddressRef.current) return;

    const preferred =
      savedAddresses.find((a) => a.isDefault) ?? savedAddresses[0];
    if (preferred) {
      applySavedAddress(preferred);
      autoFilledRef.current = true;
    } else if (!address.fullName) {
      setAddress((prev) => ({
        ...prev,
        fullName: user.name,
        ...(user.phone && !prev.phone ? { phone: user.phone } : {}),
      }));
      autoFilledRef.current = true;
    }
  }, [user, savedAddresses, applySavedAddress, address.fullName]);

  const cartProductIdsKey = useMemo(() => {
    const ids = new Set<number>();
    for (const [rawKey, qty] of Object.entries(cartItems)) {
      if (qty <= 0) continue;
      const parsed = parseCartKey(rawKey);
      if (parsed) ids.add(parsed.productId);
    }
    return Array.from(ids).sort((a, b) => a - b).join(',');
  }, [cartItems]);

  useEffect(() => {
    if (!cartProductIdsKey) {
      setProducts([]);
      return;
    }
    const ids = cartProductIdsKey.split(',').map(Number);
    let active = true;
    fetchProductsByIds(ids)
      .then((list) => {
        if (active) setProducts(list);
      })
      .catch(() => {
        if (active) setError('Could not load product details right now.');
      });
    return () => {
      active = false;
    };
  }, [cartProductIdsKey]);

  const lineItems = useMemo(() => {
    const byId = new Map<number, Product>(products.map((p) => [p.id, p]));
    return Object.entries(cartItems)
      .filter(([, qty]) => qty > 0)
      .flatMap(([rawKey, qty]) => {
        const parsed = parseCartKey(rawKey);
        if (!parsed) return [];
        const product = byId.get(parsed.productId) ?? null;
        const variant =
          parsed.size && product?.variants
            ? product.variants.find((v) => v.size === parsed.size)
            : undefined;
        return [
          {
            cartKey: rawKey,
            productId: parsed.productId,
            size: parsed.size,
            sku: variant?.sku,
            quantity: qty,
            product,
          },
        ];
      });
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
            ...(l.size ? { size: l.size } : {}),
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
        theme: { color: '#1E1E1E' },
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
      <div className="mx-auto max-w-[1440px] px-4 py-12 sm:px-6 lg:px-12">
        <div className="h-64 animate-pulse rounded-xl border border-[#E6E3DC] bg-[#EFECE6] dark:border-[#383838] dark:bg-[#222222]" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center sm:px-6">
        <div className="rounded-xl border border-[#E6E3DC] bg-white px-6 py-12 dark:border-[#383838] dark:bg-[#222222]">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#74706A] dark:text-[#AAA69E]">
            CrownMode Checkout
          </p>
          <h1 className="mt-3 font-display text-2xl font-semibold text-[#1E1E1E] sm:text-3xl dark:text-[#F5F3EF]">
            Sign in to Checkout
          </h1>
          <p className="mt-2 text-sm text-[#74706A] dark:text-[#AAA69E]">
            Your guest cart items will automatically sync after signing in.
          </p>
          <Link
            href="/login?next=/checkout"
            className="mt-6 inline-flex rounded-lg bg-[#1E1E1E] px-7 py-3 text-sm font-semibold tracking-wide text-[#F8F7F4] transition-opacity hover:opacity-90 dark:bg-[#F5F3EF] dark:text-[#171717]"
          >
            Login / Sign Up
          </Link>
        </div>
      </div>
    );
  }

  if (lineItems.length === 0 && !pendingOrderId) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center sm:px-6">
        <div className="rounded-xl border border-[#E6E3DC] bg-white px-6 py-12 dark:border-[#383838] dark:bg-[#222222]">
          <h1 className="font-display text-2xl font-semibold text-[#1E1E1E] sm:text-3xl dark:text-[#F5F3EF]">
            Your bag is empty
          </h1>
          <Link
            href="/"
            className="mt-6 inline-flex rounded-lg bg-[#1E1E1E] px-7 py-3 text-sm font-semibold tracking-wide text-[#F8F7F4] transition-opacity hover:opacity-90 dark:bg-[#F5F3EF] dark:text-[#171717]"
          >
            Continue Shopping
          </Link>
        </div>
      </div>
    );
  }

  const fieldClasses =
    'w-full rounded-lg border border-[#E6E3DC] bg-[#F8F7F4] px-3.5 py-2.5 text-sm text-[#1E1E1E] placeholder:text-[#74706A] outline-none transition-colors focus:border-[#C9A227] focus:ring-1 focus:ring-[#C9A227] dark:border-[#383838] dark:bg-[#171717] dark:text-[#F5F3EF] dark:placeholder:text-[#AAA69E] dark:focus:border-[#D4B13E]';
  const labelClasses =
    'mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.1em] text-[#1E1E1E] dark:text-[#F5F3EF]';

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-12 lg:py-12">
      {/* Editorial Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E6E3DC] pb-6 dark:border-[#383838]">
        <div className="flex flex-col gap-1.5">
          <Link
            href="/cart"
            className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wide text-[#74706A] transition-colors hover:text-[#C9A227] dark:text-[#AAA69E] dark:hover:text-[#D4B13E]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Return to Shopping Bag
          </Link>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-[#1E1E1E] sm:text-4xl dark:text-[#F5F3EF]">
            Shipping &amp; Payment
          </h1>
        </div>
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#74706A] dark:text-[#AAA69E]">
          <Lock className="h-3.5 w-3.5 text-[#C9A227]" />
          <span>256-Bit Encrypted Checkout</span>
        </div>
      </div>

      {error && (
        <div className="mt-6 flex flex-col gap-3 rounded-xl border border-[#B42318]/30 bg-[#B42318]/5 px-5 py-4 text-sm text-[#B42318] sm:flex-row sm:items-center sm:justify-between dark:border-[#F87171]/35 dark:bg-[#F87171]/10 dark:text-[#FCA5A5]">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
          {pendingOrderId && (
            <Link
              href={`/orders/${pendingOrderId}`}
              className="shrink-0 rounded-lg bg-[#1E1E1E] px-4 py-2 text-xs font-semibold tracking-wide text-[#F8F7F4] transition-opacity hover:opacity-90 dark:bg-[#F5F3EF] dark:text-[#171717]"
            >
              View Pending Order
            </Link>
          )}
        </div>
      )}

      <div className="mt-8 grid gap-8 lg:grid-cols-12 lg:items-start lg:gap-10">
        {/* Address form */}
        <form
          id="checkout-form"
          onSubmit={handleSubmit}
          className="min-w-0 space-y-5 rounded-xl border border-[#E6E3DC] bg-white p-5 sm:p-8 lg:col-span-7 dark:border-[#383838] dark:bg-[#222222]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6E3DC] pb-4 dark:border-[#383838]">
            <h2 className="font-display text-xl font-semibold text-[#1E1E1E] dark:text-[#F5F3EF]">
              Delivery Address (India)
            </h2>
            <Link
              href="/account?tab=addresses"
              className="text-xs font-semibold text-[#74706A] underline underline-offset-4 transition-colors hover:text-[#C9A227] dark:text-[#AAA69E] dark:hover:text-[#D4B13E]"
            >
              Manage addresses
            </Link>
          </div>

          {savedAddresses.length > 0 && (
            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#74706A] dark:text-[#AAA69E]">
                Saved Addresses
              </p>
              <div className="flex flex-wrap gap-2">
                {savedAddresses.map((saved) => {
                  const active = selectedAddressId === saved.id;
                  return (
                    <button
                      key={saved.id}
                      type="button"
                      onClick={() => {
                        userEditedAddressRef.current = true;
                        applySavedAddress(saved);
                      }}
                      className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                        active
                          ? 'border-[#C9A227] bg-[#171717] text-[#F5F3EF] dark:bg-[#C9A227] dark:text-[#1E1E1E]'
                          : 'border-[#E6E3DC] bg-[#F8F7F4] text-[#1E1E1E] hover:border-[#C9A227] dark:border-[#383838] dark:bg-[#171717] dark:text-[#F5F3EF] dark:hover:border-[#D4B13E]'
                      }`}
                    >
                      {saved.label} &bull; {saved.city}, {saved.postalCode}
                      {saved.isDefault ? ' (Default)' : ''}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="ship-name" className={labelClasses}>
                Full Name *
              </label>
              <input
                id="ship-name"
                type="text"
                required
                maxLength={100}
                value={address.fullName}
                onChange={(e) => {
                  userEditedAddressRef.current = true;
                  setSelectedAddressId(null);
                  setAddress({ ...address, fullName: e.target.value });
                }}
                className={fieldClasses}
              />
            </div>
            <div>
              <label htmlFor="ship-phone" className={labelClasses}>
                Phone Number *
              </label>
              <input
                id="ship-phone"
                type="tel"
                required
                placeholder="+919876543210"
                pattern="[+]?[0-9][0-9\s-]{7,14}"
                value={address.phone}
                onChange={(e) => {
                  userEditedAddressRef.current = true;
                  setSelectedAddressId(null);
                  setAddress({ ...address, phone: e.target.value });
                }}
                className={`${fieldClasses} tabular-nums`}
              />
            </div>
          </div>

          <div>
            <label htmlFor="ship-line1" className={labelClasses}>
              Address Line 1 *
            </label>
            <input
              id="ship-line1"
              type="text"
              required
              maxLength={200}
              value={address.line1}
              onChange={(e) => {
                userEditedAddressRef.current = true;
                setSelectedAddressId(null);
                setAddress({ ...address, line1: e.target.value });
              }}
              className={fieldClasses}
            />
          </div>

          <div>
            <label htmlFor="ship-line2" className={labelClasses}>
              Address Line 2 (Optional)
            </label>
            <input
              id="ship-line2"
              type="text"
              maxLength={200}
              value={address.line2 ?? ''}
              onChange={(e) => {
                userEditedAddressRef.current = true;
                setSelectedAddressId(null);
                setAddress({ ...address, line2: e.target.value });
              }}
              className={fieldClasses}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="ship-city" className={labelClasses}>
                City *
              </label>
              <input
                id="ship-city"
                type="text"
                required
                maxLength={80}
                value={address.city}
                onChange={(e) => {
                  userEditedAddressRef.current = true;
                  setSelectedAddressId(null);
                  setAddress({ ...address, city: e.target.value });
                }}
                className={fieldClasses}
              />
            </div>
            <div>
              <label htmlFor="ship-state" className={labelClasses}>
                State *
              </label>
              <input
                id="ship-state"
                type="text"
                required
                maxLength={80}
                value={address.state}
                onChange={(e) => {
                  userEditedAddressRef.current = true;
                  setSelectedAddressId(null);
                  setAddress({ ...address, state: e.target.value });
                }}
                className={fieldClasses}
              />
            </div>
            <div>
              <label htmlFor="ship-pincode" className={labelClasses}>
                PIN Code (6 digits) *
              </label>
              <input
                id="ship-pincode"
                type="text"
                required
                pattern="[1-9][0-9]{5}"
                maxLength={6}
                placeholder="411001"
                value={address.postalCode}
                onChange={(e) => {
                  userEditedAddressRef.current = true;
                  setSelectedAddressId(null);
                  setAddress({ ...address, postalCode: e.target.value });
                }}
                className={`${fieldClasses} tabular-nums`}
              />
            </div>
          </div>
        </form>

        {/* Sticky Read-Only Summary */}
        <aside className="min-w-0 rounded-xl border border-[#E6E3DC] bg-white p-5 sm:p-6 lg:sticky lg:top-28 lg:col-span-5 dark:border-[#383838] dark:bg-[#222222]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6E3DC] pb-4 dark:border-[#383838]">
            <h2 className="font-display text-xl font-semibold text-[#1E1E1E] dark:text-[#F5F3EF]">
              Order Summary
            </h2>
            <span className="shrink-0 rounded-sm bg-[#EFECE6] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#1E1E1E] dark:bg-[#2A2A2A] dark:text-[#D4B13E]">
              Server Verified
            </span>
          </div>

          <div className="mt-4 space-y-3.5">
            {lineItems.map(({ cartKey, productId, size, sku, quantity, product }) => (
              <div
                key={cartKey}
                className="flex min-w-0 items-center gap-3 text-sm"
              >
                <div className="relative aspect-[3/4] w-12 shrink-0 overflow-hidden rounded-sm bg-[#EFECE6] dark:bg-[#2A2A2A]">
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
                  <p className="truncate font-semibold text-[#1E1E1E] dark:text-[#F5F3EF]">
                    {product ? product.name : `Product #${productId}`}
                  </p>
                  <p className="text-xs text-[#74706A] tabular-nums dark:text-[#AAA69E]">
                    {size ? `Size: ${size}${sku ? ` · ${sku}` : ''} · ` : ''}
                    Qty: {quantity}
                  </p>
                </div>
                {product && (
                  <span className="shrink-0 font-semibold text-[#1E1E1E] tabular-nums dark:text-[#F5F3EF]">
                    {formatINR(product.new_price * quantity)}
                  </span>
                )}
              </div>
            ))}
          </div>

          <div className="mt-5 space-y-2 border-t border-[#E6E3DC] pt-4 text-sm tabular-nums dark:border-[#383838]">
            <div className="flex justify-between text-[#74706A] dark:text-[#AAA69E]">
              <span>Subtotal</span>
              <span className="text-[#1E1E1E] dark:text-[#F5F3EF]">
                {formatINR(subtotal)}
              </span>
            </div>
            <div className="flex justify-between text-[#74706A] dark:text-[#AAA69E]">
              <span>Shipping</span>
              <span className="font-semibold text-[#2D6A4F] dark:text-[#6EE7B7]">
                Free
              </span>
            </div>
          </div>

          <div className="mt-4 flex items-baseline justify-between border-t border-[#E6E3DC] pt-4 tabular-nums dark:border-[#383838]">
            <span className="text-sm font-semibold text-[#1E1E1E] dark:text-[#F5F3EF]">
              Estimated Total
            </span>
            <span className="font-display text-2xl font-semibold text-[#1E1E1E] dark:text-[#F5F3EF]">
              {formatINR(subtotal)}
            </span>
          </div>

          <button
            type="submit"
            form="checkout-form"
            disabled={submitting || lineItems.length === 0}
            className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#1E1E1E] px-8 py-3.5 text-sm font-semibold tracking-wide text-[#F8F7F4] transition-opacity hover:opacity-90 disabled:opacity-50 dark:bg-[#F5F3EF] dark:text-[#171717]"
          >
            <ShieldCheck className="h-4 w-4 text-[#C9A227]" />
            {submitting
              ? 'Processing Checkout…'
              : `Pay ${formatINR(subtotal)} with Razorpay`}
          </button>
          <p className="mt-2.5 text-center text-[11px] text-[#74706A] dark:text-[#AAA69E]">
            Protected by atomic stock reservation, idempotency keys &amp;
            server-side pricing.
          </p>

          {pendingOrderId && (
            <Link
              href={`/orders/${pendingOrderId}`}
              className="mt-5 inline-flex w-full items-center justify-center rounded-lg border border-[#E6E3DC] bg-[#F8F7F4] px-4 py-2.5 text-xs font-semibold tracking-wide text-[#1E1E1E] transition-colors hover:border-[#C9A227] dark:border-[#383838] dark:bg-[#171717] dark:text-[#F5F3EF] dark:hover:border-[#D4B13E]"
            >
              Open Pending Order
            </Link>
          )}
        </aside>
      </div>
    </div>
  );
}
