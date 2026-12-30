'use client';

import Image from 'next/image';
import Link from 'next/link';
import { Check, Minus, Plus, ShoppingBag, Tag } from 'lucide-react';
import { useState } from 'react';
import { useCart } from '@/context/CartContext';
import {
  formatINR,
  getCategoryLabel,
  getDiscountPercent,
} from '@/lib/format';
import type { Product } from '@/lib/types';
import { StockBadge } from './StockBadge';

export function ProductDetailClient({ product }: { product: Product }) {
  const { addToCart } = useCart();
  const [quantity, setQuantity] = useState(1);
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isOutOfStock = !product.available || product.stock <= 0;
  const maxQty = Math.min(Math.max(product.stock, 1), 20);
  const discount = getDiscountPercent(product.old_price, product.new_price);

  const categoryHref =
    product.category === 'men'
      ? '/mens'
      : product.category === 'women'
        ? '/womens'
        : '/kids';

  const handleAdd = async () => {
    if (isOutOfStock || adding) return;
    setAdding(true);
    setError(null);
    setAdded(false);
    try {
      await addToCart(product.id, quantity);
      setAdded(true);
      setTimeout(() => setAdded(false), 2500);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not add item to cart.',
      );
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Breadcrumb */}
      <nav className="mb-6 flex items-center gap-2 text-xs text-neutral-500">
        <Link href="/" className="hover:text-[#333333]">
          Shop
        </Link>
        <span>/</span>
        <Link href={categoryHref} className="hover:text-[#333333]">
          {getCategoryLabel(product.category)}
        </Link>
        <span>/</span>
        <span className="line-clamp-1 font-medium text-[#333333]">
          {product.name}
        </span>
      </nav>

      <div className="grid gap-10 lg:grid-cols-2">
        {/* Image */}
        <div className="relative aspect-[4/5] w-full overflow-hidden rounded-3xl border border-neutral-200 bg-neutral-100">
          <Image
            src={product.image}
            alt={product.name}
            fill
            priority
            sizes="(max-width: 1024px) 100vw, 50vw"
            className="object-cover object-top"
          />
          {discount > 0 && (
            <span className="absolute left-4 top-4 rounded-full bg-[#333333] px-3 py-1 text-xs font-bold text-[#FFD700]">
              {discount}% OFF
            </span>
          )}
        </div>

        {/* Details */}
        <div className="flex flex-col">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-neutral-100 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-neutral-600">
              {getCategoryLabel(product.category)}
            </span>
            <StockBadge stock={product.stock} available={product.available} />
          </div>

          <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-[#333333] sm:text-3xl">
            {product.name}
          </h1>

          <div className="mt-5 flex items-baseline gap-3">
            <span className="text-3xl font-extrabold text-[#333333]">
              {formatINR(product.new_price)}
            </span>
            {product.old_price > product.new_price && (
              <>
                <span className="text-lg text-neutral-400 line-through">
                  {formatINR(product.old_price)}
                </span>
                <span className="text-sm font-semibold text-emerald-700">
                  Save {formatINR(product.old_price - product.new_price)}
                </span>
              </>
            )}
          </div>
          <p className="mt-1 text-xs text-neutral-500">
            Inclusive of all taxes · Verified server-side at checkout
          </p>

          {product.description && (
            <div className="mt-6 border-t border-neutral-200 pt-5">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
                Description
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-neutral-700">
                {product.description}
              </p>
            </div>
          )}

          {Array.isArray(product.tags) && product.tags.length > 0 && (
            <div className="mt-5 flex flex-wrap items-center gap-2">
              <Tag className="h-3.5 w-3.5 text-neutral-400" />
              {product.tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1 text-xs text-neutral-600"
                >
                  #{tag}
                </span>
              ))}
            </div>
          )}

          {/* Quantity & Add to cart */}
          <div className="mt-8 flex flex-wrap items-center gap-4 border-t border-neutral-200 pt-6">
            <div className="inline-flex items-center rounded-full border border-neutral-300 bg-white">
              <button
                type="button"
                disabled={isOutOfStock || quantity <= 1}
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="Decrease quantity"
                className="p-3 text-[#333333] disabled:opacity-30"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="min-w-8 text-center text-sm font-semibold text-[#333333]">
                {quantity}
              </span>
              <button
                type="button"
                disabled={isOutOfStock || quantity >= maxQty}
                onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
                aria-label="Increase quantity"
                className="p-3 text-[#333333] disabled:opacity-30"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              disabled={isOutOfStock || adding}
              onClick={handleAdd}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-[#333333] px-8 py-3.5 text-sm font-bold text-[#FFD700] transition hover:bg-black disabled:cursor-not-allowed disabled:bg-neutral-300 disabled:text-neutral-600 sm:flex-none"
            >
              {added ? (
                <>
                  <Check className="h-4 w-4" />
                  Added to Cart
                </>
              ) : isOutOfStock ? (
                'Out of Stock'
              ) : adding ? (
                'Adding…'
              ) : (
                <>
                  <ShoppingBag className="h-4 w-4" />
                  Add to Cart
                </>
              )}
            </button>

            <Link
              href="/cart"
              className="inline-flex items-center justify-center rounded-full border border-neutral-300 px-6 py-3.5 text-sm font-semibold text-[#333333] transition hover:border-[#333333]"
            >
              Go to Cart
            </Link>
          </div>

          {error && (
            <p className="mt-3 text-xs font-medium text-rose-600">{error}</p>
          )}
        </div>
      </div>
    </div>
  );
}
