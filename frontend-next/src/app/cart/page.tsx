'use client';

import Image from 'next/image';
import Link from 'next/link';
import { Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { StockBadge } from '@/components/StockBadge';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { fetchProducts } from '@/lib/api';
import { formatINR } from '@/lib/format';
import type { Product } from '@/lib/types';

export default function CartPage() {
  const { user, loading: authLoading } = useAuth();
  const { cartItems, loading: cartLoading, addToCart, decrementItem, removeItem } =
    useCart();
  const [products, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchProducts()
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
  }, []);

  const lineItems = useMemo(() => {
    const byId = new Map<number, Product>(products.map((p) => [p.id, p]));
    return Object.entries(cartItems)
      .filter(([, qty]) => qty > 0)
      .map(([rawId, qty]) => {
        const productId = Number(rawId);
        return {
          productId,
          quantity: qty,
          product: byId.get(productId) ?? null,
        };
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
      <div className="mx-auto max-w-5xl px-4 py-12">
        <div className="h-48 animate-pulse rounded-3xl bg-neutral-200" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="text-3xl font-extrabold tracking-tight text-[#333333]">
        Shopping Cart
      </h1>

      {!user && lineItems.length > 0 && (
        <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          You&apos;re browsing as a guest.{' '}
          <Link
            href="/login?next=/checkout"
            className="font-semibold underline hover:text-black"
          >
            Login or Sign Up
          </Link>{' '}
          to sync your cart and proceed to checkout.
        </div>
      )}

      {error && (
        <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {lineItems.length === 0 ? (
        <div className="mt-8 rounded-3xl border border-neutral-200 bg-white p-14 text-center">
          <ShoppingBag className="mx-auto h-10 w-10 text-neutral-300" />
          <h2 className="mt-4 text-lg font-bold text-[#333333]">
            Your cart is empty
          </h2>
          <p className="mt-1 text-sm text-neutral-500">
            Explore our collections or ask the AI Stylist for recommendations.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link
              href="/"
              className="rounded-full bg-[#333333] px-6 py-2.5 text-sm font-semibold text-[#FFD700] hover:bg-black"
            >
              Browse Shop
            </Link>
            <Link
              href="/search"
              className="rounded-full border border-neutral-300 px-6 py-2.5 text-sm font-semibold text-[#333333] hover:border-[#333333]"
            >
              AI Search
            </Link>
          </div>
        </div>
      ) : (
        <div className="mt-8 grid gap-8 lg:grid-cols-3">
          {/* Items */}
          <div className="space-y-4 lg:col-span-2">
            {lineItems.map(({ productId, quantity, product }) => (
              <div
                key={productId}
                className="flex gap-4 rounded-2xl border border-neutral-200 bg-white p-4"
              >
                <div className="relative h-24 w-20 shrink-0 overflow-hidden rounded-xl bg-neutral-100">
                  {product ? (
                    <Image
                      src={product.image}
                      alt={product.name}
                      fill
                      sizes="80px"
                      className="object-cover object-top"
                    />
                  ) : null}
                </div>

                <div className="flex flex-1 flex-col justify-between">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <Link
                        href={`/product/${productId}`}
                        className="text-sm font-semibold text-[#333333] hover:underline"
                      >
                        {product ? product.name : `Product #${productId}`}
                      </Link>
                      {product && (
                        <div className="mt-1 flex items-center gap-2">
                          <span className="text-sm font-bold text-[#333333]">
                            {formatINR(product.new_price)}
                          </span>
                          <StockBadge
                            stock={product.stock}
                            available={product.available}
                          />
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => void removeItem(productId)}
                      aria-label={`Remove product ${productId}`}
                      className="rounded-full p-1.5 text-neutral-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="mt-3 flex items-center justify-between">
                    <div className="inline-flex items-center rounded-full border border-neutral-300">
                      <button
                        type="button"
                        onClick={() => void decrementItem(productId)}
                        aria-label="Decrease quantity"
                        className="p-1.5 text-[#333333] hover:bg-neutral-100 rounded-l-full"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="min-w-8 text-center text-xs font-semibold">
                        {quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => void addToCart(productId, 1)}
                        aria-label="Increase quantity"
                        className="p-1.5 text-[#333333] hover:bg-neutral-100 rounded-r-full"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {product && (
                      <span className="text-sm font-bold text-[#333333]">
                        {formatINR(product.new_price * quantity)}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Summary */}
          <div className="h-fit rounded-2xl border border-neutral-200 bg-white p-6">
            <h2 className="text-lg font-bold text-[#333333]">Order Summary</h2>
            <div className="mt-4 space-y-2 border-b border-neutral-200 pb-4 text-sm">
              <div className="flex justify-between text-neutral-600">
                <span>Subtotal (estimated)</span>
                <span>{formatINR(subtotal)}</span>
              </div>
              <div className="flex justify-between text-neutral-600">
                <span>Shipping</span>
                <span className="text-emerald-700 font-medium">Free</span>
              </div>
            </div>
            <div className="mt-4 flex justify-between text-base font-extrabold text-[#333333]">
              <span>Total</span>
              <span>{formatINR(subtotal)}</span>
            </div>
            <p className="mt-1 text-[11px] text-neutral-500">
              Final prices and stock are verified server-side at checkout.
            </p>

            <Link
              href={user ? '/checkout' : '/login?next=/checkout'}
              className="mt-6 inline-flex w-full items-center justify-center rounded-full bg-[#FFD700] px-6 py-3 text-sm font-bold text-[#333333] transition hover:bg-[#333333] hover:text-[#FFD700]"
            >
              {user ? 'Proceed to Checkout' : 'Login to Checkout'}
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
