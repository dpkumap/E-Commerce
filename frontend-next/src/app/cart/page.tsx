'use client';

import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, Minus, Plus, ShieldCheck, ShoppingBag, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { StockBadge } from '@/components/StockBadge';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { fetchProductsByIds } from '@/lib/api';
import { parseCartKey } from '@/lib/cart-key';
import { formatINR, getCategoryLabel } from '@/lib/format';
import type { Product } from '@/lib/types';

export default function CartPage() {
  const { user, loading: authLoading } = useAuth();
  const { cartItems, loading: cartLoading, addToCart, decrementItem, removeItem } =
    useCart();
  const [products, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const cartProductIds = useMemo(() => {
    const ids = new Set<number>();
    for (const [rawKey, qty] of Object.entries(cartItems)) {
      if (qty <= 0) continue;
      const parsed = parseCartKey(rawKey);
      if (parsed) ids.add(parsed.productId);
    }
    return Array.from(ids).sort((a, b) => a - b);
  }, [cartItems]);
  const cartProductIdsKey = cartProductIds.join(',');

  useEffect(() => {
    if (!cartProductIdsKey) {
      setProducts([]);
      setLoadingProducts(false);
      return;
    }
    const ids = cartProductIdsKey.split(',').map(Number);
    let active = true;
    setLoadingProducts(true);
    fetchProductsByIds(ids)
      .then((list) => {
        if (active) setProducts(list);
      })
      .catch(() => {
        if (active) setError('Could not load product prices right now.');
      })
      .finally(() => {
        if (active) setLoadingProducts(false);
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
            availableStock: variant ? variant.stock : (product?.stock ?? 0),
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

  if (authLoading || cartLoading || loadingProducts) {
    return (
      <div className="mx-auto max-w-[1440px] px-4 py-12 sm:px-6 lg:px-12">
        <div className="h-64 animate-pulse rounded-xl border border-[#E6E3DC] bg-[#EFECE6] dark:border-[#383838] dark:bg-[#222222]" />
      </div>
    );
  }

  const totalCount = lineItems.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-12 lg:py-12">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E6E3DC] pb-6 dark:border-[#383838]">
        <div className="flex flex-col gap-1">
          <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#74706A] dark:text-[#AAA69E]">
            CrownMode &bull; Bag
          </span>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-[#1E1E1E] sm:text-4xl dark:text-[#F5F3EF]">
            Your Shopping Bag
          </h1>
        </div>
        <p className="text-sm text-[#74706A] tabular-nums dark:text-[#AAA69E]">
          {totalCount} {totalCount === 1 ? 'item' : 'items'}
        </p>
      </div>

      {!user && lineItems.length > 0 && (
        <div className="mt-6 rounded-xl border border-[#C9A227]/40 bg-[#C9A227]/10 px-4 py-3 text-sm text-[#1E1E1E] dark:border-[#D4B13E]/35 dark:bg-[#D4B13E]/10 dark:text-[#F5F3EF]">
          You&apos;re browsing as a guest.{' '}
          <Link
            href="/login?next=/checkout"
            className="font-semibold underline underline-offset-4 hover:text-[#C9A227] dark:hover:text-[#D4B13E]"
          >
            Login or Sign Up
          </Link>{' '}
          to sync your cart and proceed to checkout.
        </div>
      )}

      {error && (
        <div className="mt-6 rounded-xl border border-[#B42318]/30 bg-[#B42318]/5 px-4 py-3 text-sm text-[#B42318] dark:border-[#F87171]/35 dark:bg-[#F87171]/10 dark:text-[#FCA5A5]">
          {error}
        </div>
      )}

      {lineItems.length === 0 ? (
        <div className="mt-8 rounded-xl border border-[#E6E3DC] bg-white px-6 py-16 text-center dark:border-[#383838] dark:bg-[#222222]">
          <ShoppingBag className="mx-auto h-10 w-10 text-[#74706A] dark:text-[#AAA69E]" />
          <h2 className="mt-4 font-display text-2xl font-semibold text-[#1E1E1E] dark:text-[#F5F3EF]">
            Your bag is empty
          </h2>
          <p className="mt-2 text-sm text-[#74706A] dark:text-[#AAA69E]">
            Explore our collections or ask the AI Stylist for curated picks.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              href="/"
              className="rounded-lg bg-[#1E1E1E] px-6 py-3 text-sm font-semibold tracking-wide text-[#F8F7F4] transition-opacity hover:opacity-90 dark:bg-[#F5F3EF] dark:text-[#171717]"
            >
              Browse Shop
            </Link>
            <Link
              href="/search"
              className="rounded-lg border border-[#E6E3DC] bg-white px-6 py-3 text-sm font-semibold tracking-wide text-[#1E1E1E] transition-colors hover:border-[#C9A227] dark:border-[#383838] dark:bg-[#222222] dark:text-[#F5F3EF] dark:hover:border-[#D4B13E]"
            >
              AI Search
            </Link>
          </div>
        </div>
      ) : (
        <div className="mt-8 grid gap-8 lg:grid-cols-12 lg:items-start lg:gap-10">
          {/* Line Items */}
          <div className="min-w-0 space-y-4 lg:col-span-8">
            {lineItems.map(({ cartKey, productId, size, sku, quantity, availableStock, product }) => (
              <article
                key={cartKey}
                className="flex gap-4 rounded-xl border border-[#E6E3DC] bg-white p-4 sm:gap-5 sm:p-5 dark:border-[#383838] dark:bg-[#222222]"
              >
                <Link
                  href={`/product/${productId}`}
                  className="relative aspect-[3/4] w-20 shrink-0 overflow-hidden rounded-lg bg-[#EFECE6] sm:w-28 dark:bg-[#2A2A2A]"
                >
                  {product ? (
                    <Image
                      src={product.image}
                      alt={product.name}
                      fill
                      sizes="(max-width: 640px) 80px, 112px"
                      className="object-cover object-top"
                    />
                  ) : null}
                </Link>

                <div className="flex min-w-0 flex-1 flex-col justify-between gap-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 flex-col gap-1">
                      {product && (
                        <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#74706A] dark:text-[#AAA69E]">
                          {getCategoryLabel(product.category)}
                        </span>
                      )}
                      <Link
                        href={`/product/${productId}`}
                        className="text-sm font-semibold leading-snug text-[#1E1E1E] transition-colors hover:text-[#C9A227] sm:text-base dark:text-[#F5F3EF] dark:hover:text-[#D4B13E]"
                      >
                        {product ? product.name : `Product #${productId}`}
                      </Link>
                      {size && (
                        <p className="font-mono text-[11px] font-semibold text-[#74706A] dark:text-[#AAA69E]">
                          Size: {size}
                          {sku ? ` · ${sku}` : ''}
                        </p>
                      )}
                      {product && (
                        <div className="mt-1 flex flex-wrap items-center gap-2">
                          <StockBadge
                            stock={availableStock}
                            available={product.available}
                          />
                        </div>
                      )}
                    </div>

                    {product && (
                      <div className="shrink-0 text-right tabular-nums">
                        <p className="text-base font-semibold text-[#1E1E1E] sm:text-lg dark:text-[#F5F3EF]">
                          {formatINR(product.new_price * quantity)}
                        </p>
                        {product.old_price > product.new_price && (
                          <p className="text-xs text-[#74706A] line-through dark:text-[#AAA69E]">
                            {formatINR(product.old_price * quantity)}
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between border-t border-[#E6E3DC] pt-3 dark:border-[#383838]">
                    <div className="inline-flex items-center rounded-lg border border-[#E6E3DC] bg-[#F8F7F4] dark:border-[#383838] dark:bg-[#171717]">
                      <button
                        type="button"
                        onClick={() => void decrementItem(cartKey)}
                        aria-label="Decrease quantity"
                        className="flex h-9 w-9 items-center justify-center text-[#1E1E1E] transition-colors hover:text-[#C9A227] dark:text-[#F5F3EF] dark:hover:text-[#D4B13E]"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="min-w-8 text-center text-xs font-semibold text-[#1E1E1E] tabular-nums dark:text-[#F5F3EF]">
                        {quantity}
                      </span>
                      <button
                        type="button"
                        disabled={product ? quantity >= availableStock : false}
                        onClick={() => void addToCart(productId, 1, size)}
                        aria-label="Increase quantity"
                        className="flex h-9 w-9 items-center justify-center text-[#1E1E1E] transition-colors hover:text-[#C9A227] disabled:opacity-30 dark:text-[#F5F3EF] dark:hover:text-[#D4B13E]"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => void removeItem(cartKey)}
                      aria-label={`Remove product ${productId}${size ? ` size ${size}` : ''}`}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wide text-[#74706A] transition-colors hover:text-[#B42318] dark:text-[#AAA69E] dark:hover:text-[#F87171]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>

          {/* Sticky Order Summary */}
          <aside className="min-w-0 rounded-xl border border-[#E6E3DC] bg-white p-5 sm:p-6 lg:sticky lg:top-28 lg:col-span-4 dark:border-[#383838] dark:bg-[#222222]">
            <h2 className="border-b border-[#E6E3DC] pb-4 font-display text-xl font-semibold text-[#1E1E1E] dark:border-[#383838] dark:text-[#F5F3EF]">
              Order Summary
            </h2>
            <div className="mt-4 space-y-3 border-b border-[#E6E3DC] pb-4 text-sm tabular-nums dark:border-[#383838]">
              <div className="flex justify-between text-[#74706A] dark:text-[#AAA69E]">
                <span>Subtotal (estimated)</span>
                <span className="font-semibold text-[#1E1E1E] dark:text-[#F5F3EF]">
                  {formatINR(subtotal)}
                </span>
              </div>
              <div className="flex justify-between text-[#74706A] dark:text-[#AAA69E]">
                <span>Shipping across India</span>
                <span className="font-semibold text-[#2D6A4F] dark:text-[#6EE7B7]">
                  Free
                </span>
              </div>
              <div className="flex justify-between text-xs text-[#74706A] dark:text-[#AAA69E]">
                <span>Estimated GST</span>
                <span>Included</span>
              </div>
            </div>
            <div className="mt-4 flex items-baseline justify-between tabular-nums">
              <span className="text-sm font-semibold text-[#1E1E1E] dark:text-[#F5F3EF]">
                Total
              </span>
              <span className="font-display text-2xl font-semibold text-[#1E1E1E] dark:text-[#F5F3EF]">
                {formatINR(subtotal)}
              </span>
            </div>
            <p className="mt-1.5 text-[11px] text-[#74706A] dark:text-[#AAA69E]">
              Final prices and stock are verified server-side at checkout.
            </p>

            <Link
              href={user ? '/checkout' : '/login?next=/checkout'}
              className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#1E1E1E] px-6 py-3.5 text-sm font-semibold tracking-wide text-[#F8F7F4] transition-opacity hover:opacity-90 dark:bg-[#F5F3EF] dark:text-[#171717]"
            >
              {user ? 'Proceed to Checkout' : 'Login to Checkout'}
              <ArrowRight className="h-4 w-4" />
            </Link>

            <div className="mt-4 flex items-center justify-center gap-2 text-xs text-[#74706A] dark:text-[#AAA69E]">
              <ShieldCheck className="h-4 w-4 text-[#C9A227]" />
              <span>7-day complimentary returns &amp; exchanges</span>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
